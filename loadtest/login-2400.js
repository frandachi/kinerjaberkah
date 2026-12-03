/**
 * k6 — stress/load login 2400 pegawai (Kinerja Berkah)
 *
 * Alur tiap VU:
 *   1) GET  /api/auth/captcha
 *   2) parse teks captcha dari SVG
 *   3) POST /api/auth/login
 *   4) (opsional) GET /api/auth/me + GET /api/kpis (simulasi buka KPI)
 *
 * Contoh:
 *   k6 run loadtest/login-2400.js \
 *     -e BASE_URL=https://pasiongov.com/kinerjaberkah/api \
 *     -e USERS_FILE=loadtest/users.csv \
 *     -e SCENARIO=spike
 *
 * SCENARIO:
 *   spike   = 0 → 2400 VU dalam 2 menit, tahan 5 menit (tutup buku)
 *   ramp    = naik bertahap 10 menit ke 2400, tahan 10 menit
 *   smoke   = 10 VU / 1 menit (uji skrip)
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { Counter, Rate, Trend } from 'k6/metrics';
import encoding from 'k6/encoding';

const BASE_URL = String(__ENV.BASE_URL || 'https://pasiongov.com/kinerjaberkah/api').replace(/\/$/, '');
const USERS_FILE = __ENV.USERS_FILE || 'loadtest/users.csv';
const SCENARIO = (__ENV.SCENARIO || 'smoke').toLowerCase();
const THINK = Number(__ENV.THINK_SECONDS || 1);
const DO_KPI = String(__ENV.FETCH_KPI || '1') !== '0';

const loginOk = new Counter('login_ok');
const loginFail = new Counter('login_fail');
const captchaFail = new Counter('captcha_fail');
const loginErrorRate = new Rate('login_error_rate');
const loginDuration = new Trend('login_duration_ms', true);

const users = new SharedArray('users', () => {
  const raw = open(USERS_FILE);
  const lines = String(raw)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
  const start = /^username\s*,\s*password/i.test(lines[0]) ? 1 : 0;
  const rows = [];
  for (let i = start; i < lines.length; i += 1) {
    const parts = lines[i].split(',');
    if (parts.length < 2) continue;
    rows.push({
      username: parts[0].trim(),
      password: parts.slice(1).join(',').trim(),
    });
  }
  if (!rows.length) {
    throw new Error(`Tidak ada user di ${USERS_FILE}. Salin users.csv.example → users.csv`);
  }
  return rows;
});

function scenarioOpts() {
  if (SCENARIO === 'spike') {
    return {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '2m', target: 2400 },
        { duration: '5m', target: 2400 },
        { duration: '2m', target: 0 },
      ],
      gracefulRampDown: '1m',
    };
  }
  if (SCENARIO === 'ramp') {
    return {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '10m', target: 2400 },
        { duration: '10m', target: 2400 },
        { duration: '3m', target: 0 },
      ],
      gracefulRampDown: '2m',
    };
  }
  return {
    executor: 'constant-vus',
    vus: Number(__ENV.SMOKE_VUS || 10),
    duration: __ENV.SMOKE_DURATION || '1m',
  };
}

export const options = {
  scenarios: {
    login_2400: scenarioOpts(),
  },
  thresholds: {
    // Target tutup buku: login sukses ≥ 95%, p95 < 3s (sesuaikan setelah baseline)
    login_error_rate: ['rate<0.05'],
    http_req_failed: ['rate<0.08'],
    login_duration_ms: ['p(95)<3000', 'p(99)<8000'],
    http_req_duration: ['p(95)<5000'],
  },
  // Banyak koneksi paralel ke origin yang sama
  discardResponseBodies: false,
};

function pickUser() {
  // Sebar VU ke baris CSV; jika CSV < 2400, user dipakai berulang (OK untuk stress infra)
  const idx = (__VU - 1 + __ITER * 997) % users.length;
  return users[idx];
}

function extractCaptchaText(imageDataUrl) {
  if (!imageDataUrl) return '';
  let svg = String(imageDataUrl);
  const comma = svg.indexOf(',');
  if (svg.startsWith('data:') && comma >= 0) {
    const meta = svg.slice(0, comma);
    const payload = svg.slice(comma + 1);
    if (/;base64/i.test(meta)) {
      svg = encoding.b64decode(payload, 's');
    } else {
      try {
        svg = decodeURIComponent(payload);
      } catch (_) {
        svg = payload;
      }
    }
  }
  // Huruf captcha ada di elemen <text>...</text>
  const re = /<text\b[^>]*>([^<]+)<\/text>/gi;
  let m;
  let out = '';
  while ((m = re.exec(svg)) !== null) {
    out += String(m[1] || '').trim();
  }
  return out.toUpperCase();
}

function getCaptcha() {
  const res = http.get(`${BASE_URL}/auth/captcha`, {
    tags: { name: 'GET /auth/captcha' },
    timeout: '30s',
  });
  const ok = check(res, {
    'captcha status 200': (r) => r.status === 200,
    'captcha has id': (r) => {
      try {
        return !!(r.json('id') || (r.json() || {}).id);
      } catch (_) {
        return false;
      }
    },
  });
  if (!ok) {
    captchaFail.add(1);
    return null;
  }
  let body;
  try {
    body = res.json();
  } catch (_) {
    captchaFail.add(1);
    return null;
  }
  const answer = extractCaptchaText(body.image);
  if (!answer || answer.length < 4) {
    captchaFail.add(1);
    return null;
  }
  return { id: body.id, answer };
}

export default function () {
  const user = pickUser();
  const captcha = getCaptcha();
  if (!captcha) {
    loginErrorRate.add(1);
    loginFail.add(1);
    sleep(THINK);
    return;
  }

  const payload = JSON.stringify({
    username: user.username,
    password: user.password,
    captchaId: captcha.id,
    captcha: captcha.answer,
  });

  const started = Date.now();
  const res = http.post(`${BASE_URL}/auth/login`, payload, {
    headers: { 'Content-Type': 'application/json' },
    tags: { name: 'POST /auth/login' },
    timeout: '60s',
  });
  loginDuration.add(Date.now() - started);

  let token = '';
  try {
    token = res.json('token') || '';
  } catch (_) {
    token = '';
  }

  const ok = check(res, {
    'login status 200': (r) => r.status === 200,
    'login has token': () => !!token,
  });

  if (ok) {
    loginOk.add(1);
    loginErrorRate.add(0);
    if (DO_KPI && token) {
      const headers = { Authorization: `Bearer ${token}` };
      http.get(`${BASE_URL}/auth/me`, { headers, tags: { name: 'GET /auth/me' }, timeout: '30s' });
      http.get(`${BASE_URL}/kpis?fields=summary`, {
        headers,
        tags: { name: 'GET /kpis' },
        timeout: '60s',
      });
    }
  } else {
    loginFail.add(1);
    loginErrorRate.add(1);
  }

  sleep(THINK);
}

export function handleSummary(data) {
  const path = __ENV.SUMMARY_PATH || 'loadtest/results/login-2400-summary.json';
  return {
    stdout: textSummary(data),
    [path]: JSON.stringify(data, null, 2),
  };
}

function textSummary(data) {
  const m = data.metrics || {};
  const get = (name, key) => (m[name] && m[name].values && m[name].values[key]) || 0;
  return [
    '',
    '=== Kinerja Berkah — Login Load Summary ===',
    `BASE_URL     : ${BASE_URL}`,
    `SCENARIO     : ${SCENARIO}`,
    `users.csv    : ${users.length} akun`,
    `login_ok     : ${get('login_ok', 'count')}`,
    `login_fail   : ${get('login_fail', 'count')}`,
    `captcha_fail : ${get('captcha_fail', 'count')}`,
    `login p95 ms : ${Number(get('login_duration_ms', 'p(95)') || 0)}`,
    `http failed  : ${Number(get('http_req_failed', 'rate') || 0)}`,
    '',
  ].join('\n');
}
