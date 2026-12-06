const crypto = require('crypto');

const CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TTL_MS = 5 * 60 * 1000;
// Stateless signed captcha: aman multi-worker Passenger, tanpa file/store bersama.
const usedIds = new Map(); // anti-replay lokal (best-effort)

function secret() {
  return process.env.JWT_SECRET || process.env.CAPTCHA_SECRET || 'kb-captcha-fallback';
}

function hashAnswer(value) {
  return crypto.createHash('sha256').update(String(value).trim().toUpperCase()).digest('hex');
}

function randomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function randomChar() {
  return CHARSET[randomInt(0, CHARSET.length - 1)];
}

function generateText(length = 5) {
  let out = '';
  for (let i = 0; i < length; i += 1) out += randomChar();
  return out;
}

// Font bitmap 5x7. Digambar sebagai <rect> (bukan <text>) sehingga karakter
// captcha tidak bisa diekstrak langsung dari markup/source gambar.
const GLYPHS = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
};

function glyphFor(ch) {
  return GLYPHS[ch] || GLYPHS['2'];
}

function svgCaptcha(text) {
  const px = 4; // ukuran 1 piksel font
  const glyphW = 5 * px;
  const gap = 9;
  const chars = [...text];
  const contentW = chars.length * glyphW + (chars.length - 1) * gap;
  const width = contentW + 24;
  const height = 68;
  const marginX = 12;
  const baseY = 18;

  const groups = chars.map((ch, i) => {
    const gx = marginX + i * (glyphW + gap) + randomInt(-2, 2);
    const gy = baseY + randomInt(-6, 6);
    const rotate = randomInt(-18, 18);
    const cx = gx + glyphW / 2;
    const cy = gy + (7 * px) / 2;
    const fill = `rgb(${randomInt(20, 80)},${randomInt(45, 105)},${randomInt(120, 190)})`;
    const glyph = glyphFor(ch);

    let rects = '';
    glyph.forEach((row, ry) => {
      [...row].forEach((cell, rx) => {
        if (cell !== '#') return;
        const jx = gy + ry * px;
        rects += `<rect x="${gx + rx * px}" y="${jx}" width="${px - 0.6}" height="${px - 0.6}" rx="0.8" fill="${fill}"/>`;
      });
    });

    return `<g transform="rotate(${rotate} ${cx} ${cy})">${rects}</g>`;
  }).join('');

  const lines = Array.from({ length: 6 }, () => {
    const x1 = randomInt(0, width);
    const y1 = randomInt(0, height);
    const x2 = randomInt(0, width);
    const y2 = randomInt(0, height);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgba(15,23,42,0.22)" stroke-width="${randomInt(1, 2)}" />`;
  }).join('');

  const dots = Array.from({ length: 26 }, () => {
    const cx = randomInt(2, width - 2);
    const cy = randomInt(2, height - 2);
    return `<circle cx="${cx}" cy="${cy}" r="${randomInt(1, 2)}" fill="rgba(15,23,42,0.20)" />`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="verification image">
    <rect width="100%" height="100%" fill="#f8fafc"/>
    ${dots}${lines}${groups}
  </svg>`;
}

function sign(payloadB64) {
  return crypto.createHmac('sha256', secret()).update(payloadB64).digest('base64url');
}

function pruneUsed() {
  const now = Date.now();
  for (const [id, exp] of usedIds.entries()) {
    if (exp <= now) usedIds.delete(id);
  }
}

function createCaptcha() {
  pruneUsed();
  const text = generateText(5);
  const payload = {
    h: hashAnswer(text),
    e: Date.now() + TTL_MS,
    n: crypto.randomBytes(8).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const id = `${payloadB64}.${sign(payloadB64)}`;
  const svg = svgCaptcha(text);
  return {
    id,
    image: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
  };
}

function consumeCaptcha(id, answer) {
  pruneUsed();
  if (!id || typeof id !== 'string' || !id.includes('.')) return false;
  if (usedIds.has(id)) return false;
  const [payloadB64, sig] = id.split('.');
  if (!payloadB64 || !sig || sign(payloadB64) !== sig) return false;
  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return false;
  }
  if (!payload || !payload.h || !payload.e || payload.e <= Date.now()) return false;
  if (!answer || String(answer).trim().length < 4) return false;
  const ok = payload.h === hashAnswer(answer);
  if (ok) usedIds.set(id, payload.e);
  return ok;
}

module.exports = { createCaptcha, consumeCaptcha };
