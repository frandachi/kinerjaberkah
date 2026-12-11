const POLARITY_VALUES = ['maximize', 'minimize', 'faster', 'range', 'stabilize'];
/**
 * Maximize A (Excel):
 *   IF(Target=0, IF(R>0,200%, IF(R=0,100%,0%)), MAX(0%, 1+(R−T)/ABS(T)))
 * Rollback: set false → R/T×100%; Target=0 → 0% (Maximize B/C tidak berubah).
 */
const MAXIMIZE_A_ZERO_TARGET_SPECIAL = true;
const DEFAULT_BATAS = {
  A: [60, 100, 105, 110],
  B: [80, 100, 110, 120],
  C: [60, 100, 120, 140],
};
const MINIMIZE_A_BATAS = [60, 100, 110, 120];
const MINIMIZE_B_BATAS = [40, 60, 80, 120];
const MINIMIZE_C_BATAS = [0.25, 1, 2, 3];
/** Minimize D (Target 0): skor3 ≤ 10, skor2 ≤ 50 — Actual − Target. */
const MINIMIZE_D_BATAS = [10, 50, 999, 999];
function batasOfRow(row) {
  const nums = [row && row.batas2, row && row.batas3, row && row.batas4, row && row.batas5].map(Number);
  if (nums.every((n) => Number.isFinite(n))) return nums;
  if (row && Array.isArray(row.batas) && row.batas.length === 4 && row.batas.every((n) => Number.isFinite(Number(n)))) {
    return row.batas.map(Number);
  }
  return DEFAULT_BATAS[row && row.skala] || DEFAULT_BATAS.A;
}
const POL_META_FALLBACK = {
  maximize_a: { rumus: 'maximize', skala: 'A', batas: DEFAULT_BATAS.A },
  maximize_b: { rumus: 'maximize', skala: 'B', batas: DEFAULT_BATAS.B },
  maximize_c: { rumus: 'maximize', skala: 'C', batas: DEFAULT_BATAS.C },
  minimize: { rumus: 'minimize', skala: 'A', batas: MINIMIZE_A_BATAS },
  minimize_a: { rumus: 'minimize', skala: 'A', batas: MINIMIZE_A_BATAS },
  minimize_b: { rumus: 'minimize', skala: 'B', batas: MINIMIZE_B_BATAS },
  minimize_c: { rumus: 'stabilize', skala: 'C', batas: MINIMIZE_C_BATAS },
  minimize_d: { rumus: 'stabilize', skala: 'C', batas: MINIMIZE_D_BATAS },
  faster: { rumus: 'faster', skala: 'B', batas: DEFAULT_BATAS.B },
  range: { rumus: 'range', skala: 'A', batas: DEFAULT_BATAS.A },
  stabilize: { rumus: 'stabilize', skala: 'C', batas: MINIMIZE_C_BATAS },
};
let polMeta = { ...POL_META_FALLBACK };

function setPolaritasMeta(rows) {
  const next = { ...POL_META_FALLBACK };
  for (const row of rows || []) {
    const kode = String(row.kode || '').trim().toLowerCase();
    const rumus = String(row.rumus || '').trim().toLowerCase();
    const skala = String(row.skala || '').trim().toUpperCase();
    if (kode && POLARITY_VALUES.includes(rumus) && ['A', 'B', 'C'].includes(skala)) {
      next[kode] = { rumus, skala, batas: batasOfRow(row) };
    }
  }
  polMeta = next;
}

function polaritySkala(polarity) {
  const value = (polarity || '').toString().trim().toLowerCase();
  return polMeta[value] ? polMeta[value].skala : '';
}

function polarityBatas(polarity) {
  const value = (polarity || '').toString().trim().toLowerCase();
  return polMeta[value] ? polMeta[value].batas : null;
}

function normalizePolarity(polarity) {
  const value = (polarity || 'maximize').toString().trim().toLowerCase();
  if (polMeta[value]) return polMeta[value].rumus;
  if (POLARITY_VALUES.includes(value)) return value;
  return 'maximize';
}

/** Maximize A saja (bukan B/C). Bare "maximize"/kosong di app = default skala A. */
function isMaximizeA(polarity) {
  const raw = String(polarity || '').trim().toLowerCase();
  if (raw === 'maximize_b' || raw === 'maximize_c') return false;
  if (raw === 'maximize_a') return true;
  if (normalizePolarity(polarity) !== 'maximize') return false;
  const skala = polaritySkala(polarity);
  if (skala === 'B' || skala === 'C') return false;
  return true;
}

/** Minimize A saja (bukan B/C/D). */
function isMinimizeA(polarity) {
  return String(polarity || '').trim().toLowerCase() === 'minimize_a';
}

/**
 * Samakan skala % bila Realisasi/Target tercampur rasio (0,95) vs persen (95/100).
 * Hanya saat rasio mentah ekstrem (>300% atau <5%) agar angka wajar tidak diubah.
 * Hanya untuk satuan percentage: satuan number/currency/score (mis. target
 * jumlah temuan 1/bulan, realisasi 13) adalah hitungan mentah — menafsirkannya
 * sebagai rasio membuat 13/1 terbaca 13% (kasus KPI-IBP-247 Okt/Nov).
 * Tanpa unitType (pemanggil lama) perilaku lama dipertahankan.
 */
function normalizeMaximizePercentPair(actual, target, unitType) {
  let a = parseFloat(actual);
  let t = parseFloat(target);
  if (!Number.isFinite(a) || !Number.isFinite(t) || t === 0) return { a, t };
  if (unitType && String(unitType).trim().toLowerCase() !== 'percentage') return { a, t };
  const ratio = a / t;
  if (!(ratio > 3 || ratio < 0.05)) return { a, t };
  // Realisasi masih rasio, target sudah persen
  if (a > 0 && a <= 1.5 && Math.abs(t) >= 10) return { a: a * 100, t };
  // Target masih rasio, realisasi sudah persen
  if (Math.abs(t) > 0 && Math.abs(t) <= 1.5 && Math.abs(a) >= 10) return { a, t: t * 100 };
  return { a, t };
}

/**
 * Maximize A penuh (hasil dalam % untuk band skor):
 * IF(T=0, IF(R>0,200, IF(R=0,100,0)), MAX(0, 1+(R−T)/ABS(T))*100)
 */
function maximizeAPencapaian(actual, target, unitType) {
  const norm = normalizeMaximizePercentPair(actual, target, unitType);
  const a = norm.a;
  const t = norm.t;
  if (!Number.isFinite(a) || !Number.isFinite(t)) return 0;
  if (t === 0) {
    if (a > 0) return 200;
    if (a === 0) return 100;
    return 0;
  }
  const ach = 1 + (a - t) / Math.abs(t);
  return Math.max(0, ach) * 100;
}

/**
 * Minimize A penuh (hasil dalam % untuk band skor):
 * IF(R=0, IF(T>0,200%, IF(T=0,100%,0%)), 1+(T−R)/ABS(R))
 * Catatan: cabang R≠0 & T=0 tidak terdefinisi (bagi nol) → 0%.
 */
function minimizeAPencapaian(actual, target) {
  const a = parseFloat(actual);
  const t = parseFloat(target);
  if (!Number.isFinite(a) || !Number.isFinite(t)) return 0;
  if (a === 0) {
    if (t > 0) return 200;
    if (t === 0) return 100;
    return 0;
  }
  if (t === 0) return 0;
  return (1 + (t - a) / Math.abs(a)) * 100;
}

/**
 * Hitung % pencapaian sesuai polaritas:
 * - Maximize A (flag): rumus Excel di maximizeAPencapaian
 * - Minimize A: rumus Excel di minimizeAPencapaian
 * - Maximize B/C: (Realisasi ÷ Target) × 100%; Target 0 → 0%
 * - Minimize B/Faster: (Target ÷ Realisasi) × 100%
 * - Minimize C / stabilize: ROUND(Realisasi − Target, 2) %
 */
function computePencapaianByPolarity(actual, target, polarity = 'maximize', options = {}) {
  const a = parseFloat(actual);
  const t = parseFloat(target);
  if (Number.isNaN(a) || Number.isNaN(t)) return 0;

  const mode = normalizePolarity(polarity);
  const lowerRatio = options.lowerRatio ?? 0.9;
  const upperRatio = options.upperRatio ?? 1.1;
  const unitType = options.unitType || options.unit || '';

  // Minimize C / stabilize: ROUND(Realisasi − Target, 2) %
  if (mode === 'stabilize') {
    return Math.round((a - t) * 100) / 100;
  }

  // Minimize A: IF(R=0, IF(T>0,200%, IF(T=0,100%,0%)), 1+(T−R)/ABS(R))
  if (isMinimizeA(polarity)) {
    return minimizeAPencapaian(a, t);
  }

  // Target 0 & Realisasi 0:
  // - Minimize/Faster: 100%
  // - Maximize A (flag): 100%
  // - Maximize B/C / flag off: 0%
  if (t === 0 && a === 0) {
    if (mode === 'minimize' || mode === 'faster') return 100;
    if (MAXIMIZE_A_ZERO_TARGET_SPECIAL && isMaximizeA(polarity)) return maximizeAPencapaian(a, t, unitType);
    return 0;
  }

  // Minimize B/Faster: Target ÷ Realisasi (positif & negatif).
  if (mode === 'minimize' || mode === 'faster') {
    if (a === 0) return 100;
    return (t / a) * 100;
  }

  if (mode === 'range') {
    if (t === 0) return 0;
    const bb = t * lowerRatio;
    const ba = t * upperRatio;
    if (a >= bb && a <= ba) return 100;
    if (a < bb) return bb !== 0 ? (a / bb) * 100 : 0;
    return a !== 0 ? (ba / a) * 100 : 0;
  }

  // Maximize A (flag aktif): rumus Excel penuh
  if (MAXIMIZE_A_ZERO_TARGET_SPECIAL && isMaximizeA(polarity)) {
    return maximizeAPencapaian(a, t, unitType);
  }

  // Maximize B / C / flag off: Realisasi / Target × 100%
  if (t === 0) return 0;
  const norm = normalizeMaximizePercentPair(a, t, unitType);
  if (!Number.isFinite(norm.a) || !Number.isFinite(norm.t) || norm.t === 0) return 0;
  return (norm.a / norm.t) * 100;
}

module.exports = {
  normalizePolarity,
  computePencapaianByPolarity,
  normalizeMaximizePercentPair,
  isMaximizeA,
  isMinimizeA,
  minimizeAPencapaian,
  POLARITY_VALUES,
  setPolaritasMeta,
  polaritySkala,
  polarityBatas,
  DEFAULT_BATAS,
  MINIMIZE_A_BATAS,
  MINIMIZE_B_BATAS,
  MINIMIZE_C_BATAS,
  MAXIMIZE_A_ZERO_TARGET_SPECIAL,
};
