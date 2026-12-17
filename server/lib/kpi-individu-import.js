/**
 * Import KPI Individu dari template Excel per pegawai
 * (JABATAN | NAMA | NPP | PERSPEKTIF | INDIKATOR | Ukuran | Bobot | Target Tahunan | Jan R/T … Des R/T).
 *
 * KPI individu disimpan per pasangan unit_name + jabatan pegawai (sesuai data pegawai),
 * jadi pegawai dicocokkan dulu lalu unit & jabatan diambil dari tabel pegawai.
 */

const { normalizeNameKey, stripNameSymbols, normalizePerspectiveKey } = require('./kpi-master');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
const UNIT_CODES = ['percentage', 'currency', 'score', 'number'];
const PERSPECTIVES = ['financial', 'customer', 'internal_process', 'learning_growth'];
const POLARITIES = [
  'maximize', 'minimize', 'faster', 'range', 'stabilize',
  'maximize_a', 'maximize_b', 'maximize_c',
  'minimize_a', 'minimize_b', 'minimize_c', 'minimize_d',
];

/** Terima label Excel ("Maximize A") maupun kode DB (maximize_a). */
function normalizePolarityCode(raw) {
  const p = String(raw == null ? '' : raw)
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
  if (!p) return null;
  if (/minimi[sz]e\s*c|stabilize|stabilisasi|stabil/.test(p)) return 'minimize_c';
  if (/minimi[sz]e\s*d/.test(p)) return 'minimize_d';
  if (/minimi[sz]e\s*b/.test(p)) return 'minimize_b';
  if (/minimi[sz]e\s*a/.test(p) || /^minimi[sz]e$/.test(p)) return 'minimize_a';
  if (/minimi[sz]e/.test(p)) return 'minimize_a';
  if (/faster|waktu/.test(p)) return 'faster';
  if (/range|rentang/.test(p)) return 'range';
  if (/maximi[sz]e\s*c/.test(p)) return 'maximize_c';
  if (/maximi[sz]e\s*b/.test(p)) return 'maximize_b';
  if (/maximi[sz]e\s*a/.test(p)) return 'maximize_a';
  if (/^maximi[sz]e$/.test(p)) return 'maximize';
  const compact = p.replace(/\s+/g, '_');
  return POLARITIES.includes(compact) ? compact : null;
}

function normSpace(v) {
  return String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
}

function normalizeName(v) {
  return normSpace(v)
    .toLowerCase()
    .replace(/[.,'`’"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeJabatan(v) {
  return normSpace(v).toLowerCase();
}

/**
 * Cocokkan jabatan file ke jabatan pegawai (frasa utuh, case-insensitive).
 * Contoh:
 *   "Customer Service" → "Customer Service Cabang Kelas 2"
 *                     → "Head Customer Service Cabang Koordinator Kelas 1"
 *   "Pemimpin Cabang"  → "Pemimpin Cabang Kelas 1"
 *                     ≠ "Pemimpin Cabang Pembantu …" / "Pemimpin Cabang Koordinator …"
 *                       (kecuali kata itu sudah ada di jabatan file)
 */
function jabatanMatches(fileJab, pegawaiJab) {
  const f = normalizeJabatan(fileJab);
  const p = normalizeJabatan(pegawaiJab);
  if (!f || !p) return false;
  if (f === p) return true;

  // Frasa file harus muncul sebagai kata utuh di jabatan pegawai (bukan substring acak).
  const esc = f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|\\s)(${esc})(?=\\s|$)`);
  const m = p.match(re);
  if (!m || m.index == null) return false;

  const after = p.slice(m.index + m[0].length).trim();
  // "Pemimpin Cabang" jangan ikut ke "... Pembantu/Koordinator" kecuali file menyebutnya.
  if (!/\bpembantu\b/.test(f) && /^pembantu\b/.test(after)) return false;
  if (!/\bko+ordinator\b/.test(f) && /^ko+ordinator\b/.test(after)) return false;
  return true;
}

/**
 * Semua pasangan unik (unit_name, jabatan) pegawai aktif yang cocok kolom JABATAN file.
 * Satu baris wakil pegawai per pasangan (untuk isi PIC / metadata).
 */
function findPairsByJabatan(pegawaiRows, jabatan) {
  const hits = (pegawaiRows || []).filter((row) => {
    const status = String(row.status || 'aktif').toLowerCase();
    if (status && status !== 'aktif' && status !== 'active' && status !== '') return false;
    return jabatanMatches(jabatan, row.jabatan);
  });
  const byPair = new Map();
  for (const row of hits) {
    const unitName = normSpace(row.unit_name);
    const jab = normSpace(row.jabatan);
    if (!unitName || !jab) continue;
    const key = `${unitName.toLowerCase()}|${jab.toLowerCase()}`;
    if (!byPair.has(key)) byPair.set(key, row);
  }
  return [...byPair.values()];
}

/**
 * Klasifikasi tipe unit kerja dari nama unit (selaras orgOfUnit di sync-kpi-unit-from-pemimpin).
 * Return salah satu: kck | kc | kcp | divisi | departemen | ukk | unit | project | null.
 */
function orgOfUnitName(name) {
  const u = String(name || '').trim();
  if (!u) return null;
  if (/^divisi\b/i.test(u)) return 'divisi';
  if (/^departemen/i.test(u)) return 'departemen';
  if (/^ukk\b/i.test(u)) return 'ukk';
  if (/^unit\b/i.test(u)) return 'unit';
  if (/^project\b/i.test(u) || /^proyek\b/i.test(u)) return 'project';
  if (/^cabang pembantu\b/i.test(u) || /^capem\b/i.test(u)) return 'kcp';
  if (/^cabang utama\b/i.test(u) || /^cabang koordinator\b/i.test(u) || /^kck\b/i.test(u)) return 'kc'; // KCK digabung ke KC
  if (/^cabang\b/i.test(u)) return 'kc';
  return null;
}

const UNIT_TYPE_FILTERS = ['kc', 'kcp', 'divisi', 'departemen', 'ukk', 'unit', 'project', 'syariah', 'konvensional']; // kck → kc

/**
 * Filter pasangan pegawai berdasarkan daftar tipe unit kerja (unitTypes)
 * dan/atau daftar nama unit spesifik (unitNames).
 * - Tipe dasar: kck/kc/kcp/divisi/departemen/ukk/unit/project (berdasarkan prefix nama unit).
 * - "syariah"     → unit kantor (KCK/KC/KCP) yang namanya mengandung "Syariah".
 * - "konvensional" → unit kantor (KCK/KC/KCP) yang namanya TIDAK mengandung "Syariah".
 * - unitNames non-kosong → hanya unit yang namanya ada di daftar (match persis, case-insensitive).
 * - Semua filter digabung AND antar-kategori; dalam kategori digabung OR.
 *   Kosong / 'all' → tanpa filter.
 */
function filterPairsByUnitTypes(pairs, unitTypes, unitNames) {
  const wanted = (Array.isArray(unitTypes) ? unitTypes : [])
    .map((t) => String(t || '').trim().toLowerCase())
    .filter(Boolean);
  const names = (Array.isArray(unitNames) ? unitNames : [])
    .map((u) => String(u || '').trim())
    .filter(Boolean);
  let result = pairs;
  if (wanted.length && !wanted.includes('all')) {
    const base = wanted.filter((t) => t !== 'syariah' && t !== 'konvensional');
    const hasSyariah = wanted.includes('syariah');
    const hasKonvensional = wanted.includes('konvensional');
    if (base.length) {
      result = result.filter((p) => base.includes(orgOfUnitName(p.unit_name)));
    }
    if (hasSyariah || hasKonvensional) {
      result = result.filter((p) => {
        const org = orgOfUnitName(p.unit_name);
        const isKantor = org === 'kc' || org === 'kcp'; // kck digabung ke kc
        if (!isKantor) return false;
        const isSyariahName = /syariah/i.test(String(p.unit_name || ''));
        return (hasSyariah && isSyariahName) || (hasKonvensional && !isSyariahName);
      });
    }
  }
  if (names.length) {
    const nameSet = new Set(names.map((u) => u.toLowerCase()));
    result = result.filter((p) => nameSet.has(String(p.unit_name || '').trim().toLowerCase()));
  }
  return result;
}

function cleanNpp(v) {
  return normSpace(v)
    .replace(/^npp\s*[.:\-]?\s*/i, '')
    .replace(/\s+/g, '')
    .toLowerCase();
}

function nppHead(v) {
  const head = cleanNpp(v).split('.')[0] || '';
  return head.replace(/^0+(?=\d)/, '');
}

function namesSimilar(a, b) {
  const x = normalizeName(a);
  const y = normalizeName(b);
  if (!x || !y) return true;
  if (x === y || x.includes(y) || y.includes(x)) return true;
  const tx = new Set(x.split(' ').filter((t) => t.length > 1));
  const ty = y.split(' ').filter((t) => t.length > 1);
  if (!tx.size || !ty.length) return false;
  const overlap = ty.filter((t) => tx.has(t)).length;
  return overlap / Math.min(tx.size, ty.length) >= 0.5;
}

function buildPegawaiIndex(rows) {
  const byNpp = new Map();
  const byHead = new Map();
  const byName = new Map();
  const byJabatan = new Map();
  const byUnitJabatan = new Map();
  const push = (map, key, row) => {
    if (!key) return;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(row);
  };
  for (const row of rows) {
    const status = String(row.status || 'aktif').toLowerCase();
    if (status && status !== 'aktif' && status !== 'active') continue;
    push(byNpp, cleanNpp(row.npp), row);
    push(byHead, nppHead(row.npp), row);
    push(byName, normalizeName(row.name), row);
    const j = normalizeJabatan(row.jabatan);
    push(byJabatan, j, row);
    const u = normalizeJabatan(row.unit_name);
    if (j && u) push(byUnitJabatan, `${u}|${j}`, row);
  }
  return { byNpp, byHead, byName, byJabatan, byUnitJabatan };
}

function pickByJabatan(cands, jabatan) {
  const j = normalizeJabatan(jabatan);
  if (!j) return null;
  const hit = cands.filter((c) => normalizeJabatan(c.jabatan) === j);
  return hit.length === 1 ? hit[0] : null;
}

function pickByName(cands, nama) {
  const hit = cands.filter((c) => namesSimilar(c.name, nama));
  return hit.length === 1 ? hit[0] : null;
}

/**
 * Import KPI individu berbasis JABATAN (bukan NPP/nama).
 * @returns {{ pegawai: object|null, via: string, reason?: string }}
 */
function matchPegawai(index, { jabatan }, pegawaiRows = null) {
  const j = normSpace(jabatan);
  if (!j) {
    return {
      pegawai: null,
      via: '',
      reason: 'Jabatan kosong di file — import KPI individu memakai kolom JABATAN',
    };
  }

  const rows = Array.isArray(pegawaiRows) && pegawaiRows.length
    ? pegawaiRows
    : [...(index?.byNpp?.values() || [])].flat();

  // Unit dari file diabaikan; sebar ke semua unit yang punya jabatan cocok.
  const pairs = findPairsByJabatan(rows, j);
  if (!pairs.length) {
    return {
      pegawai: null,
      via: 'jabatan',
      reason: `Tidak ada pegawai aktif dengan jabatan "${j}" di unit kantor manapun`,
    };
  }
  // Satu wakil; ekspansi ke semua unit dilakukan di route import-individu.
  return { pegawai: pairs[0], via: 'jabatan', pairs };
}

function toNumberOrNull(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function cleanMonthly(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const m of MONTHS) {
    const n = toNumberOrNull(obj[m]);
    if (n !== null) out[m] = String(Math.round(n * 10000) / 10000);
  }
  return out;
}

/** Indeks bulan berjalan (0 = Jan) menurut waktu WIB. */
function currentMonthIndexWib(now = new Date()) {
  return new Date(now.getTime() + 7 * 3600 * 1000).getUTCMonth();
}

/**
 * Bulan terakhir yang realisasinya boleh diterima: bulan lalu (bulan berjalan belum tutup buku).
 * Di bulan Januari yang diunggah adalah realisasi tahun lalu, jadi semua bulan diterima.
 */
function lastClosedMonthIndexWib(now = new Date()) {
  const m = currentMonthIndexWib(now) - 1;
  return m < 0 ? 11 : m;
}

function lastFilledActual(monthly_data) {
  const filled = MONTHS.filter((m) => monthly_data[m] !== undefined);
  const actual = filled.length ? Number(monthly_data[filled[filled.length - 1]]) : 0;
  return Math.round(actual * 100) / 100;
}

/**
 * Bulan-bulan paling akhir yang realisasinya 0 untuk SEMUA KPI dalam satu file dianggap belum diisi
 * (sel rumus Excel yang menghasilkan 0), lalu dibuang. Berhenti di bulan pertama yang punya nilai ≠ 0.
 * @returns {string[]} bulan yang dibuang
 */
function trimTrailingZeroMonths(kpis) {
  const dropped = [];
  for (let i = MONTHS.length - 1; i >= 0; i -= 1) {
    const m = MONTHS[i];
    const values = kpis.map((k) => k.monthly_data[m]).filter((v) => v !== undefined);
    if (!values.length) continue;
    if (values.some((v) => Number(v) !== 0)) break;
    dropped.unshift(m);
  }
  if (dropped.length) {
    kpis.forEach((k) => {
      dropped.forEach((m) => delete k.monthly_data[m]);
      k.actual = lastFilledActual(k.monthly_data);
    });
  }
  return dropped;
}

/**
 * @param {number} [maxMonthIdx] realisasi untuk bulan setelah indeks ini diabaikan
 *   (bulan yang belum berjalan); target bulanan tetap disimpan.
 */
function sanitizeKpi(raw, idx, maxMonthIdx = 11) {
  const name = normSpace(raw && raw.name).slice(0, 255);
  if (!name) return null;
  const unit = UNIT_CODES.includes(raw.unit) ? raw.unit : 'percentage';
  const perspective = PERSPECTIVES.includes(raw.perspective) ? raw.perspective : 'financial';
  const polarity = normalizePolarityCode(raw.polarity) || 'maximize_a';
  // Excel sering menyimpan 15% sebagai 0.15 (format Persen). Skala sistem = 0–100.
  // Ambang < 1 agar bobot 1% (nilai 1) tidak dikali jadi 100.
  let weight = toNumberOrNull(raw.weight) || 0;
  if (weight > 0 && weight < 1) weight *= 100;
  weight = Math.max(0, Math.min(999.99, weight));
  const monthly_data = cleanMonthly(raw.monthly_data);
  const futureDropped = MONTHS.slice(maxMonthIdx + 1).filter((m) => monthly_data[m] !== undefined);
  futureDropped.forEach((m) => delete monthly_data[m]);
  const monthly_target = cleanMonthly(raw.monthly_target);
  return {
    name,
    unit,
    perspective,
    polarity,
    weight: Math.round(weight * 100) / 100,
    target: normSpace(raw.target).slice(0, 255),
    monthly_data,
    monthly_target,
    actual: lastFilledActual(monthly_data),
    sort_order: idx + 1,
    futureDropped,
  };
}

const JUTA = 1000000;

function currencyValues(kpi) {
  const vals = [...Object.values(kpi.monthly_data || {}), ...Object.values(kpi.monthly_target || {}), kpi.actual, kpi.target];
  return vals.map((v) => (v === '' || v == null ? NaN : Number(v))).filter(Number.isFinite);
}

function medianOf(values) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Median |nilai| bukan nol sebuah KPI currency (0 bila kosong). */
function currencyMagnitude(kpi) {
  return medianOf(currencyValues(kpi).map(Math.abs).filter((v) => v > 0));
}

/**
 * Satuan master currency = Juta Rupiah. Label "Juta Rupiah" di template tidak bisa dipercaya
 * (file Capem berlabel juta tapi isinya Rupiah penuh), sedangkan agregat besar dalam juta
 * (mis. 3.468.412 juta) sah menembus 1.000.000. Rupiah penuh bila:
 * - ada nilai ≥ 1 miliar (tidak mungkin dalam juta), atau
 * - ≥ 90% nilai ≥ 1 juta (nilai kumulatif dalam juta biasanya baru menembus 1.000.000 di
 *   pertengahan tahun) DAN, bila ada pembanding (median KPI kode master sama milik pegawai lain),
 *   hasil ÷ 1 juta lebih dekat (skala log) ke pembanding.
 */
function looksLikeFullRupiah(kpi, peerMagnitude = 0) {
  const vals = currencyValues(kpi).map(Math.abs).filter((v) => v > 0);
  if (!vals.length || Math.max(...vals) < JUTA) return false;
  if (Math.max(...vals) >= JUTA * 1000) return true;
  if (vals.filter((v) => v >= JUTA).length / vals.length < 0.9) return false;
  if (!(peerMagnitude > 0)) return true;
  const m = medianOf(vals);
  const dist = (x) => Math.abs(Math.log10(x) - Math.log10(peerMagnitude));
  return dist(m / JUTA) < dist(m);
}

function rupiahToJutaKpi(kpi) {
  const conv = (v) => String(Math.round((Number(v) / JUTA) * 10000) / 10000);
  const mapMonthly = (obj) => Object.fromEntries(Object.entries(obj || {}).map(([m, v]) => [m, conv(v)]));
  const t = kpi.target === '' || kpi.target == null ? NaN : Number(kpi.target);
  return {
    monthly_data: mapMonthly(kpi.monthly_data),
    monthly_target: mapMonthly(kpi.monthly_target),
    actual: Math.round((Number(kpi.actual) || 0) / JUTA * 10000) / 10000,
    target: Number.isFinite(t) ? conv(t) : kpi.target ?? '',
  };
}

const PERSPECTIVE_PREFIX = { financial: 'FIN', customer: 'CUS', internal_process: 'IBP', learning_growth: 'LNG' };

/** Kunci pencocokan nama master: abaikan huruf besar/kecil, spasi, dan tanda baca. */
function masterNameKey(name) {
  return normalizeNameKey(name).replace(/[^\p{L}\p{N}%]+/gu, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Satu nama KPI per perspektif = satu kode master. Nama yang sudah ada dipakai ulang,
 * nama baru dibuatkan kode berikutnya (KPI-FIN-01, KPI-CUS-01, …).
 */
function createMasterResolver(masterRows, takenCodes = []) {
  const byKey = new Map();
  const used = new Set(takenCodes);
  const created = [];
  const register = (master, names) => {
    names.forEach((nm) => {
      const k = masterNameKey(nm);
      if (k && !byKey.has(`${master.perspective}|${k}`)) byKey.set(`${master.perspective}|${k}`, master);
    });
  };

  for (const row of masterRows) {
    const master = {
      code: row.code,
      name: stripNameSymbols(row.name),
      perspective: normalizePerspectiveKey(row.perspective),
      unit: UNIT_CODES.includes(row.unit) ? row.unit : null,
      polarity: normalizePolarityCode(row.polarity),
      isNew: false,
    };
    used.add(row.code);
    let aliases = row.match_names;
    if (typeof aliases === 'string') {
      try { aliases = JSON.parse(aliases); } catch { aliases = []; }
    }
    register(master, [row.name, ...(Array.isArray(aliases) ? aliases : [])]);
  }

  function resolve(kpi) {
    const perspective = normalizePerspectiveKey(kpi.perspective);
    const key = masterNameKey(kpi.name);
    if (!key) return null;
    const hit = byKey.get(`${perspective}|${key}`);
    if (hit) return hit;

    let code = null;
    if (perspective === 'financial' && key === 'laba bersih konsolidasi' && !used.has('KPI-FIN-01')) code = 'KPI-FIN-01';
    if (!code) {
      const prefix = PERSPECTIVE_PREFIX[perspective] || 'GEN';
      // KPI-FIN-01 dicadangkan untuk Laba Bersih (lihat kpi-master RESERVED_CODES).
      let n = perspective === 'financial' ? 2 : 1;
      do {
        code = `KPI-${prefix}-${String(n).padStart(2, '0')}`;
        n += 1;
      } while (used.has(code));
    }
    used.add(code);
    const master = {
      code,
      name: stripNameSymbols(kpi.name),
      perspective,
      unit: kpi.unit,
      polarity: kpi.polarity,
      isNew: true,
    };
    byKey.set(`${perspective}|${key}`, master);
    created.push(master);
    return master;
  }

  return { resolve, created };
}

module.exports = {
  MONTHS,
  POLARITIES,
  normalizePolarityCode,
  normSpace,
  normalizeName,
  normalizeJabatan,
  jabatanMatches,
  findPairsByJabatan,
  orgOfUnitName,
  filterPairsByUnitTypes,
  UNIT_TYPE_FILTERS,
  cleanNpp,
  namesSimilar,
  buildPegawaiIndex,
  matchPegawai,
  sanitizeKpi,
  currentMonthIndexWib,
  lastClosedMonthIndexWib,
  trimTrailingZeroMonths,
  looksLikeFullRupiah,
  currencyMagnitude,
  medianOf,
  rupiahToJutaKpi,
  masterNameKey,
  createMasterResolver,
};
