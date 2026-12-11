const f = [
  { value: 'maximize_a', label: 'Maximize A', shortLabel: 'Maximize A', formula: 'IF(Target=0, IF(R>0,200%, IF(R=0,100%,0%)), MAX(0%,1+(R−T)/ABS(T)))' },
  { value: 'maximize_b', label: 'Maximize B', shortLabel: 'Maximize B', formula: 'Pencapaian = (Realisasi ÷ Target) × 100%' },
  { value: 'maximize_c', label: 'Maximize C', shortLabel: 'Maximize C', formula: 'Pencapaian = (Realisasi ÷ Target) × 100%' },
  { value: 'maximize', label: 'Maximize (More is better)', shortLabel: 'Maximize', formula: 'Pencapaian = (Realisasi ÷ Target) × 100%' },
  { value: 'minimize_a', label: 'Minimize A', shortLabel: 'Minimize A', formula: 'IF(R=0, IF(T>0,200%, IF(T=0,100%,0%)), 1+(T−R)/ABS(R))' },
  { value: 'minimize_b', label: 'Minimize B', shortLabel: 'Minimize B', formula: 'Pencapaian = (Target ÷ Realisasi) × 100%' },
  { value: 'minimize_c', label: 'Minimize C', shortLabel: 'Minimize C', formula: 'Pencapaian = ROUND(Realisasi − Target, 2) %' },
  { value: 'minimize_d', label: 'Minimize D', shortLabel: 'Minimize D', formula: 'Pencapaian = ROUND(Realisasi − Target, 2) — khusus KPI Denda/Kerugian Regulator, Target 0 (skor 4 = 0, skor 3 ≤ 10, skor 2 ≤ 50)' },
  { value: 'minimize', label: 'Minimize (Less is better)', shortLabel: 'Minimize', formula: 'Pencapaian = (Target ÷ Realisasi) × 100%' },
  { value: 'faster', label: 'Faster (Time-based)', shortLabel: 'Faster', formula: 'Pencapaian = (Target waktu ÷ Realisasi waktu) × 100%' },
  { value: 'range', label: 'Range (90%–110% = 100%)', shortLabel: 'Range', formula: 'BB ≤ Realisasi ≤ BA → 100%; di luar range proporsional' },
];

const kbBatasPreset = { A: [60, 100, 105, 110], B: [80, 100, 110, 120], C: [60, 100, 120, 140] };
const kbMinA = [60, 100, 110, 120];
const kbMinB = [40, 60, 80, 120];
const kbMinC = [0.25, 1, 2, 3];
function kbRowBatas(row, skala) {
  const fromList = Array.isArray(row && row.batas) ? row.batas.map(Number) : [row && row.batas2, row && row.batas3, row && row.batas4, row && row.batas5].map(Number);
  if (fromList.length === 4 && fromList.every((n) => Number.isFinite(n))) return fromList;
  return kbBatasPreset[skala] || kbBatasPreset.A;
}
const kbPolBase = {
  maximize_a: { rumus: 'maximize', skala: 'A', batas: kbBatasPreset.A },
  maximize_b: { rumus: 'maximize', skala: 'B', batas: kbBatasPreset.B },
  maximize_c: { rumus: 'maximize', skala: 'C', batas: kbBatasPreset.C },
  minimize: { rumus: 'minimize', skala: 'A', batas: kbMinA },
  minimize_a: { rumus: 'minimize', skala: 'A', batas: kbMinA },
  minimize_b: { rumus: 'minimize', skala: 'B', batas: kbMinB },
  minimize_c: { rumus: 'stabilize', skala: 'C', batas: kbMinC },
  minimize_d: { rumus: 'stabilize', skala: 'C', batas: [10, 50, 999, 999] },
  faster: { rumus: 'faster', skala: 'B', batas: kbBatasPreset.B },
  range: { rumus: 'range', skala: 'A', batas: kbBatasPreset.A },
  stabilize: { rumus: 'stabilize', skala: 'C', batas: kbMinC },
};
let kbPol = { ...kbPolBase };
function kbLoadPol() {
  try {
    const rows = JSON.parse(localStorage.getItem('kb_polaritas') || 'null');
    if (!Array.isArray(rows)) return;
    const next = { ...kbPolBase };
    for (const row of rows) {
      const kode = String(row.kode || '').trim().toLowerCase();
      const rumus = String(row.rumus || '').trim().toLowerCase();
      const skala = String(row.skala || '').trim().toUpperCase();
      if (kode && ['maximize', 'minimize', 'faster', 'range', 'stabilize'].includes(rumus) && ['A', 'B', 'C'].includes(skala)) next[kode] = { rumus, skala, batas: kbRowBatas(row, skala) };
    }
    kbPol = next;
  } catch (e) { /* cache kosong */ }
}
function c(t) {
  kbLoadPol();
  const i = (t || 'maximize').toString().trim().toLowerCase();
  if (kbPol[i]) return kbPol[i].rumus;
  return ['maximize', 'minimize', 'faster', 'range', 'stabilize'].includes(i) ? i : 'maximize';
}
function kbSkala(t) {
  kbLoadPol();
  const i = String(t || '').trim().toLowerCase();
  return kbPol[i] ? kbPol[i].skala : '';
}
function kbIndeksFrom(p, batas) {
  const [b2, b3, b4, b5] = batas;
  if (p < b2) return 1;
  if (p < b3) return 2;
  if (p < b4) return 3;
  if (p <= b5) return 4;
  return 5;
}
function kbStabIndeks(diff, batas) {
  const x = parseFloat(diff);
  let mid = Number(batas && batas[0]);
  let high = Number(batas && batas[1]);
  if (!(mid > 0 && high > mid)) { mid = 0.25; high = 1; }
  // Batas Minimize C = poin persen (0.25% / 1%), sama unit dengan NPL 0.37%.
  // Jangan ÷100 — itu membuat selisih 0.10 jatuh ke skor 1, bukan skor 3.
  if (!Number.isFinite(x)) return 0;
  if (x < -1e-9) return 5;
  if (Math.abs(x) <= 1e-9) return 4;
  if (x <= mid) return 3;
  if (x <= high) return 2;
  return 1;
}
function kbIndeks(p, polarity, unit, ps) {
  kbLoadPol();
  const raw = String(polarity || '').trim().toLowerCase();
  if (raw === 'minimize_c' || raw === 'minimize_d' || raw === 'stabilize' || (kbPol[raw] && kbPol[raw].rumus === 'stabilize')) {
    return kbStabIndeks(p, (kbPol[raw] && kbPol[raw].batas) || (raw === 'minimize_d' ? [10, 50, 999, 999] : kbMinC));
  }
  if (raw === 'minimize') return kbIndeksFrom(p, String(unit || '') === 'score' ? kbMinB : kbMinA);
  if (kbPol[raw] && kbPol[raw].batas && kbPol[raw].rumus !== 'stabilize') return kbIndeksFrom(p, kbPol[raw].batas);
  const rumus = ['minimize', 'faster', 'range', 'maximize'].includes(raw) ? raw : 'maximize';
  let kode = 'maximize_a';
  if (rumus === 'minimize') kode = String(unit || '') === 'score' ? 'minimize_b' : 'minimize_a';
  else if (rumus === 'faster') kode = 'faster';
  else if (rumus === 'range') kode = 'range';
  else if (/learning|growth|pembelajaran|\blng\b/i.test(String(ps || ''))) kode = 'maximize_c';
  else if (String(unit || '') === 'score') kode = 'maximize_b';
  return kbIndeksFrom(p, (kbPol[kode] && kbPol[kode].batas) || kbBatasPreset.A);
}

/** Rollback Maximize A: set false → R/T×100%; Target=0 → 0%. */
const KB_MAX_A_ZERO_TARGET_SPECIAL = true;
function kbIsMaximizeA(polarity) {
  const raw = String(polarity || '').trim().toLowerCase();
  if (raw === 'maximize_b' || raw === 'maximize_c') return false;
  if (raw === 'maximize_a') return true;
  if (c(polarity) !== 'maximize') return false;
  kbLoadPol();
  const meta = kbPol[raw] || kbPolBase[raw];
  if (meta && (meta.skala === 'B' || meta.skala === 'C')) return false;
  return true;
}
/** Minimize A saja (bukan B/C/D). */
function kbIsMinimizeA(polarity) {
  return String(polarity || '').trim().toLowerCase() === 'minimize_a';
}
/** IF(R=0, IF(T>0,200%, IF(T=0,100%,0%)), 1+(T−R)/ABS(R)) */
function kbMinAPencapaian(a0, t0) {
  const a = parseFloat(a0);
  const t = parseFloat(t0);
  if (!Number.isFinite(a) || !Number.isFinite(t)) return 0;
  if (a === 0) {
    if (t > 0) return 200;
    if (t === 0) return 100;
    return 0;
  }
  if (t === 0) return 0;
  return (1 + (t - a) / Math.abs(a)) * 100;
}
/** Samakan skala % bila R/T tercampur rasio (0,95) vs persen (95). Hanya jika rasio ekstrem. Hanya satuan percentage — number/currency/score hitungan mentah (mis. Jumlah Temuan 13/1 tidak boleh jadi 13%). Tanpa unitType: perilaku lama. */
function kbNormMaxPctPair(actual, target, unitType) {
  let a = parseFloat(actual);
  let t = parseFloat(target);
  if (!Number.isFinite(a) || !Number.isFinite(t) || t === 0) return { a, t };
  if (unitType && String(unitType).trim().toLowerCase() !== 'percentage') return { a, t };
  const ratio = a / t;
  if (!(ratio > 3 || ratio < 0.05)) return { a, t };
  if (a > 0 && a <= 1.5 && Math.abs(t) >= 10) return { a: a * 100, t };
  if (Math.abs(t) > 0 && Math.abs(t) <= 1.5 && Math.abs(a) >= 10) return { a, t: t * 100 };
  return { a, t };
}
/** IF(T=0, IF(R>0,200, IF(R=0,100,0)), MAX(0,1+(R−T)/ABS(T))*100) */
function kbMaxAPencapaian(a0, t0, unitType) {
  const { a, t } = kbNormMaxPctPair(a0, t0, unitType);
  if (t === 0) {
    if (a > 0) return 200;
    if (a === 0) return 100;
    return 0;
  }
  return Math.max(0, 1 + (a - t) / Math.abs(t)) * 100;
}

/**
 * Pencapaian % sesuai polaritas:
 * - Maximize A (flag): IF(T=0,…, MAX(0%,1+(R−T)/ABS(T)))
 * - Maximize B/C: (Realisasi ÷ Target) × 100%
 * - Minimize A: IF(R=0, …, 1+(T−R)/ABS(R))
 * - Minimize B: (Target ÷ Realisasi) × 100%
 * - Minimize C / stabilize: ROUND(Realisasi − Target, 2) %
 */
function b(t, i, l = 'maximize', s = {}) {
  const a = parseFloat(t);
  const e = parseFloat(i);
  if (Number.isNaN(a) || Number.isNaN(e)) return 0;
  const n = c(l);
  const m = s.lowerRatio ?? 0.9;
  const u = s.upperRatio ?? 1.1;
  const unitType = s.unitType || s.unit || '';

  if (n === 'stabilize') {
    // Minimize C: ROUND(Realisasi − Target, 2) %
    return Math.round((a - e) * 100) / 100;
  }

  // Minimize A: IF(R=0, IF(T>0,200%, IF(T=0,100%,0%)), 1+(T−R)/ABS(R))
  if (kbIsMinimizeA(l)) return kbMinAPencapaian(a, e);

  if (e === 0 && a === 0) {
    if (n === 'minimize' || n === 'faster') return 100;
    if (KB_MAX_A_ZERO_TARGET_SPECIAL && kbIsMaximizeA(l)) return kbMaxAPencapaian(a, e, unitType);
    return 0;
  }

  if (n === 'minimize' || n === 'faster') {
    if (a === 0) return 100;
    return (e / a) * 100;
  }

  if (n === 'range') {
    if (e === 0) return 0;
    const r = e * m;
    const o = e * u;
    if (a >= r && a <= o) return 100;
    if (a < r) return r !== 0 ? (a / r) * 100 : 0;
    return a !== 0 ? (o / a) * 100 : 0;
  }

  if (KB_MAX_A_ZERO_TARGET_SPECIAL && kbIsMaximizeA(l)) return kbMaxAPencapaian(a, e, unitType);

  // Maximize B / C / flag off
  if (e === 0) return 0;
  const norm = kbNormMaxPctPair(a, e, unitType);
  if (!Number.isFinite(norm.a) || !Number.isFinite(norm.t) || norm.t === 0) return 0;
  return (norm.a / norm.t) * 100;
}

export { f as P, b as c, c as n, kbSkala as s, kbIndeks as i };
