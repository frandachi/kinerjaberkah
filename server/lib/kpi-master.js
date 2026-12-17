/**
 * Master KPI (Model B): setiap konsep KPI punya kode (KPI-FIN-01, …).
 * Anak = baris pegawai/unit dengan nama yang sama; target & realisasi dijumlahkan ke parent.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
const { normalizeUnit } = require('./kpi-scoring');

const PERSPECTIVE_PREFIX = {
  financial: 'FIN',
  customer: 'CUS',
  internal_process: 'IBP',
  learning_growth: 'LNG',
};

/** Kode yang dikunci (jangan digeser saat regenerate) */
const RESERVED_CODES = {
  'KPI-FIN-01': {
    groupKey: 'laba bersih (konsolidasi)',
    name: 'Laba Bersih (Konsolidasi)',
    perspective: 'financial',
  },
  'KPI-IBP-09': {
    groupKey: 'o/s kredit kol.1 yang direalisasikan selama <1 tahun',
    name: 'O/S Kredit Kol.1 yang direalisasikan selama <1 Tahun',
    perspective: 'internal_process',
  },
};

function parseJsonField(value, fallback = {}) {
  if (value == null || value === '') return { ...fallback };
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return { ...fallback };
  }
}

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(String(value).replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : null;
}

function stripNameSymbols(name) {
  return String(name || '')
    .replace(/^[\s#*•·\-–—]+/g, '')
    .replace(/[\s#*•·]+$/g, '')
    .trim()
    .replace(/\s+/g, ' ');
}

function normalizeNameKey(name) {
  return stripNameSymbols(name)
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function normalizePerspectiveKey(perspective) {
  const value = String(perspective || '').trim().toLowerCase();
  if (!value) return 'financial';
  if (value === 'financial' || value.includes('finansial')) return 'financial';
  if (
    value === 'customer'
    || value.includes('customer')
    || value.includes('cistom') // typo umum di Excel: CISTOMER
    || value.includes('pelanggan')
    || value.includes('nasabah')
  ) return 'customer';
  if (
    value === 'internal_process'
    || value.includes('internal')
    || value.includes('bisnis')
    || value.includes('proses')
    || value.includes('process')
  ) return 'internal_process';
  if (
    value === 'learning_growth'
    || value.includes('learning')
    || value.includes('growth')
    || value.includes('people')
  ) return 'learning_growth';
  return value;
}

/** Alias ejaan / slash / typo → satu groupKey kanonik */
const GROUP_KEY_ALIASES = {
  'pembiayaan syariah (dblm)': 'pembiayaan syariah/dblm',
  'dpk syariah (dblm)': 'dpk syariah/dblm',
  'employee integrity indeks': 'employee integrity index',
  'npl/npf gross': 'npl gross',
  'npl / npf gross': 'npl gross',
  'rasio npl/npf gross': 'npl gross',
  'rasio npl / npf gross': 'npl gross',
  'penyelesaiaan temuan audit external dan internal sesuai komitmen':
    'penyelesaian temuan audit external dan internal sesuai komitmen',
  'penyelesaian temuan audit eksternal dan internal sesuai komitmen':
    'penyelesaian temuan audit external dan internal sesuai komitmen',
  'penyelesaiaan temuan audit eksternal dan internal sesuai komitmen':
    'penyelesaian temuan audit external dan internal sesuai komitmen',
  'ertumbuhan o/s dana pihak ketiga': 'pertumbuhan o/s dpk',
  'pertumbuhan o/s dana pihak ketiga': 'pertumbuhan o/s dpk',
  'pertumbuhan o/s dpk': 'pertumbuhan o/s dpk',
  'aset': 'total aset',
  'biaya atk bbc, listrik, air, dan bbm, konsumsi dan pertemuan rapat':
    'efisiensi biaya atk, bbc, listrik, air, bbm, konsumsi dan pertemuan rapat',
  'pendapatan feebase income': 'fee based income',
  'feebase income': 'fee based income',
  'efektifitas layanan vendor tkad': 'efektivitas layanan vendor tkad',
  'engagement rate kegiatan marketing product': 'engagement rate kegiatan marketing produk',
  'liquidity overage ratio (lcr)': 'liquidity coverage ratio (lcr)',
  'liquidity overage rasio (lcr)': 'liquidity coverage ratio (lcr)',
  'index integritas pegawai': 'indeks integritas pegawai',
  'index intregitas pegawai': 'indeks integritas pegawai',
  'index kepuasan pelanggan': 'indeks kepuasan pelanggan',
  'index kualitas layanan divisi ti': 'indeks kualitas layanan divisi ti',
  'index kualitas layanan ukk - apuppt': 'indeks kualitas layanan ukk-apuppt',
  'index kualitas layanan ukk-apuppt': 'indeks kualitas layanan ukk-apuppt',
  'index kualitas layanan unit usaha syariah': 'indeks kualitas layanan unit usaha syariah',
  'rasio npl/ npf gross konsolidasi': 'rasio npl/npf gross konsolidasi',
  'rasio npl/npf gross konsolidasi': 'rasio npl/npf gross konsolidasi',
  'rasio npl / npf gross konsol': 'rasio npl/npf gross konsolidasi',
  // Varian ejaan standar/standard & singkatan CSI (1 konsep = 1 master)
  'indeks standard layanan frontliner': 'indeks standart layanan frontliner',
  'index standart layanan frontliner': 'indeks standart layanan frontliner',
  'indeks kepuasan nasabah csi': 'indeks kepuasan nasabah (csi)',
  'index kepuasan nasabah (csi)': 'indeks kepuasan nasabah (csi)',
  'index kepuasan nasabah csi': 'indeks kepuasan nasabah (csi)',
  'indeks kepuasan nasabah': 'indeks kepuasan nasabah (csi)',
  'index kepuasan nasabah': 'indeks kepuasan nasabah (csi)',
  'index kepuasan nasabah kas mobil': 'indeks kepuasan nasabah kas mobil',
  'indeks kepuasan nasabah kas mobil': 'indeks kepuasan nasabah kas mobil',
  'indeks standard layanan teller': 'indeks standart layanan teller',
  'index standart layanan teller': 'indeks standart layanan teller',
};

/** Nama tampilan kanonik per groupKey */
const CANONICAL_DISPLAY_NAMES = {
  'laba bersih': 'Laba Bersih',
  'laba bersih (konsolidasi)': 'Laba Bersih (Konsolidasi)',
  'o/s kredit kol.1 yang direalisasikan selama <1 tahun':
    'O/S Kredit Kol.1 yang direalisasikan selama <1 Tahun',
  'pembiayaan syariah/dblm': 'Pembiayaan Syariah/DBLM',
  'dpk syariah/dblm': 'DPK Syariah/DBLM',
  'employee integrity index': 'Employee Integrity Index',
  'npl gross': 'NPL Gross',
  'penyelesaian temuan audit external dan internal sesuai komitmen':
    'Penyelesaian Temuan Audit External dan Internal sesuai Komitmen',
  'pertumbuhan o/s dpk': 'Pertumbuhan O/S DPK',
  'total aset': 'Total Aset',
  'efisiensi biaya atk, bbc, listrik, air, bbm, konsumsi dan pertemuan rapat':
    'Efisiensi Biaya ATK, BBC, Listrik, Air, BBM, Konsumsi dan Pertemuan Rapat',
  'fee based income': 'Fee Based Income',
  'culture implementation index': 'Culture Implementation Index',
  'efektivitas layanan vendor tkad': 'Efektivitas Layanan Vendor TKAD',
  'engagement rate kegiatan marketing produk': 'Engagement Rate Kegiatan Marketing Produk',
  'liquidity coverage ratio (lcr)': 'Liquidity Coverage Ratio (LCR)',
  'indeks integritas pegawai': 'Indeks Integritas Pegawai',
  'indeks kepuasan pelanggan': 'Indeks Kepuasan Pelanggan',
  'rasio npl/npf gross konsolidasi': 'Rasio NPL/NPF Gross Konsolidasi',
  'indeks standart layanan frontliner': 'Indeks Standart Layanan Frontliner',
  'indeks kepuasan nasabah (csi)': 'Indeks Kepuasan Nasabah (CSI)',
  'indeks kepuasan nasabah kas mobil': 'Indeks Kepuasan Nasabah Kas Mobil',
  'indeks standart layanan teller': 'Indeks Standart Layanan Teller',
};

function stripObjectiveCodePrefix(key) {
  // "f2.1 asset …", "b6.1 realisasi…", "c1.1 index…", "l1.1. culture…"
  return String(key || '').replace(/^[a-z]\d+(?:\.\d+)*\.?\s+/, '').trim();
}

const CABANG_CAPEM_UNIT_TYPES = new Set(['kc', 'kcp', 'kk', 'kck']);

/** Konteks baris KPI berada di Cabang / Capem (bukan Divisi / unit pusat). */
function isCabangCapemContext(ctx = {}) {
  const ut = String(ctx.unitType || '').trim().toLowerCase();
  if (CABANG_CAPEM_UNIT_TYPES.has(ut)) return true;
  const un = String(ctx.unitName || '').trim().toLowerCase();
  if (/^(cabang|cabang pembantu|kantor kas)\b/.test(un)) return true;
  const jb = String(ctx.jabatan || '').trim().toLowerCase();
  if (/(^|\s)(pemimpin|wakil pemimpin|pj\.?\s*pemimpin|pj\.?\s*wakil pemimpin)\s+(cabang|cabang pembantu|capem)\b/.test(jb)) {
    return true;
  }
  return false;
}

function isLabaBersihFamily(name) {
  let key = normalizeNameKey(name);
  if (!key) return false;
  if (key.startsWith('[deprecated]')) key = key.replace(/^\[deprecated\]\s*/, '');
  key = stripObjectiveCodePrefix(key);
  if (key.includes('pertumbuhan') && key.includes('laba bersih')) return false;
  return (
    key === 'laba bersih'
    || key === 'laba bersih (konsolidasi)'
    || key === 'laba bersih konsolidasi'
  );
}

/**
 * Laba Bersih punya 2 konsep terpisah:
 *  - "Laba Bersih (Konsolidasi)" (KPI-FIN-01) untuk Divisi / unit pusat
 *  - "Laba Bersih" (master sendiri) untuk Cabang / Capem
 */
function normalizeNameForContext(name, ctx = {}) {
  if (!isLabaBersihFamily(name)) return name;
  return isCabangCapemContext(ctx) ? 'Laba Bersih' : 'Laba Bersih (Konsolidasi)';
}

/** Kunci grup: Laba Bersih dipisah konsolidasi (divisi) vs cabang/capem. */
function groupKeyForName(name) {
  let key = normalizeNameKey(name);
  if (!key) return '';
  if (key.startsWith('[deprecated]')) key = key.replace(/^\[deprecated\]\s*/, '');
  key = stripObjectiveCodePrefix(key);
  if (key.includes('pertumbuhan') && key.includes('laba bersih')) return key;
  if (key === 'laba bersih') return 'laba bersih';
  if (key === 'laba bersih (konsolidasi)' || key === 'laba bersih konsolidasi') {
    return 'laba bersih (konsolidasi)';
  }
  if (key.startsWith('laba bersih')) return 'laba bersih (konsolidasi)';
  // Samakan Col/Kol + spasi agar 1 konsep O/S Kredit <1 Tahun → KPI-IBP-09
  // (kecuali varian Direview / Kelolaan / Legal Opini)
  if (
    (key.includes('o/s kredit') || key.includes('os kredit'))
    && (key.includes('col') || key.includes('kol'))
    && key.includes('direalisasikan')
    && !key.includes('direview')
    && !key.includes('kelolaan')
    && !key.includes('legal opini')
  ) {
    const core = key
      .replace(/\bcol\b/g, 'kol')
      .replace(/kol\.\s*/g, 'kol.')
      .replace(/<\s*1/g, '<1')
      .replace(/\s+/g, ' ')
      .trim();
    if (/^o\/s kredit kol\.1 yang direalisasikan selama <1 tahun$/.test(core)) {
      return RESERVED_CODES['KPI-IBP-09'].groupKey;
    }
  }
  // Normalisasi ringan sebelum alias
  key = key
    .replace(/\bcol\b/g, 'kol')
    .replace(/kol\.\s*/g, 'kol.')
    .replace(/efektifitas/g, 'efektivitas')
    .replace(/\bproduct\b/g, 'produk')
    .replace(/\bstandard\b/g, 'standart') // varian ejaan umum Excel
    .replace(/\bindeks\b/g, 'index') // lalu alias index→indeks untuk frasa ID
    .replace(/intregitas/g, 'integritas')
  .replace(/<\s*1/g, '<1')
    .replace(/\s+/g, ' ')
    .trim();
  // Kembalikan index→indeks untuk frasa Indonesia yang sudah di-alias
  if (GROUP_KEY_ALIASES[key]) return GROUP_KEY_ALIASES[key];
  // Coba lagi setelah index/indeks swap untuk frasa ID
  const asIndeks = key.replace(/\bindex\b/g, 'indeks');
  if (GROUP_KEY_ALIASES[asIndeks]) return GROUP_KEY_ALIASES[asIndeks];
  if (GROUP_KEY_ALIASES[key.replace(/\bindeks\b/g, 'index')]) {
    return GROUP_KEY_ALIASES[key.replace(/\bindeks\b/g, 'index')];
  }
  return key;
}

function canonicalDisplayName(nameOrKey, opts = {}) {
  const key = groupKeyForName(nameOrKey) || normalizeNameKey(nameOrKey);
  if (key === 'laba bersih') return CANONICAL_DISPLAY_NAMES['laba bersih'];
  if (key === 'laba bersih (konsolidasi)') return RESERVED_CODES['KPI-FIN-01'].name;
  if (CANONICAL_DISPLAY_NAMES[key]) return CANONICAL_DISPLAY_NAMES[key];
  if (key === RESERVED_CODES['KPI-IBP-09'].groupKey) return RESERVED_CODES['KPI-IBP-09'].name;
  return stripNameSymbols(nameOrKey);
}

function isLabaBersihChildName(name) {
  const key = groupKeyForName(name);
  return key === 'laba bersih' || key === 'laba bersih (konsolidasi)';
}

function padCode(n) {
  return String(n).padStart(2, '0');
}

function sumMonthlyMaps(rows, field) {
  const out = {};
  MONTHS.forEach((m) => {
    let sum = 0;
    let has = false;
    rows.forEach((row) => {
      const obj = parseJsonField(row[field]);
      const n = toNumber(obj?.[m]);
      if (n != null) {
        sum += n;
        has = true;
      }
    });
    if (has) out[m] = Math.round(sum * 1000) / 1000;
  });
  return out;
}

function sumNumericTargets(rows) {
  let sum = 0;
  let has = false;
  rows.forEach((row) => {
    const n = toNumber(row.target);
    if (n != null) {
      sum += n;
      has = true;
      return;
    }
    const mt = parseJsonField(row.monthly_target);
    const monthSum = MONTHS.reduce((acc, m) => {
      const v = toNumber(mt?.[m]);
      return acc + (v != null ? v : 0);
    }, 0);
    if (monthSum > 0) {
      sum += monthSum;
      has = true;
    }
  });
  return has ? Math.round(sum * 1000) / 1000 : 0;
}

function sumActuals(rows, monthlyDataSum) {
  const fromMonthly = MONTHS.reduce((acc, m) => acc + (toNumber(monthlyDataSum[m]) || 0), 0);
  if (fromMonthly > 0) return Math.round(fromMonthly * 1000) / 1000;

  let fromActual = 0;
  rows.forEach((row) => {
    const n = toNumber(row.actual);
    if (n != null) fromActual += n;
  });
  return Math.round(fromActual * 1000) / 1000;
}

async function ensureSchema(db) {
  const [cols] = await db.query('SHOW COLUMNS FROM kpis LIKE ?', ['kpi_code']);
  if (!cols.length) {
    await db.query(
      "ALTER TABLE kpis ADD COLUMN kpi_code VARCHAR(32) NULL COMMENT 'Kode master KPI, mis. KPI-FIN-01' AFTER id"
    );
    try {
      await db.query('CREATE INDEX idx_kpis_kpi_code ON kpis (kpi_code)');
    } catch { /* index may exist */ }
  }

  await db.query(`
    CREATE TABLE IF NOT EXISTS master_kpis (
      code VARCHAR(32) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      perspective VARCHAR(64) NOT NULL DEFAULT 'financial',
      unit VARCHAR(64) DEFAULT 'currency',
      polarity VARCHAR(32) DEFAULT 'maximize',
      description TEXT NULL,
      match_names JSON NULL,
      match_keys JSON NULL,
      parent_kpi_id VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [mkCols] = await db.query('SHOW COLUMNS FROM master_kpis LIKE ?', ['match_keys']);
  if (!mkCols.length) {
    await db.query('ALTER TABLE master_kpis ADD COLUMN match_keys JSON NULL AFTER match_names');
  }
}

async function loadCatalogFromDb(db) {
  const [rows] = await db.query('SELECT * FROM master_kpis ORDER BY code ASC');
  const byCode = {};
  const keyToCode = {};
  rows.forEach((row) => {
    const matchNames = parseJsonField(row.match_names, []);
    const matchKeys = parseJsonField(row.match_keys, []);
    const names = Array.isArray(matchNames) ? matchNames : [];
    let keys = Array.isArray(matchKeys) && matchKeys.length
      ? matchKeys
      : names.map((n) => groupKeyForName(n)).filter(Boolean);
    // Normalisasi match_keys lama (ejaan standard/index dsb.) ke kunci kanonik sekarang,
    // agar master lama yang dibuat dengan kunci lama tetap dikenali sebagai konsep yang sama.
    keys = keys.map((k) => groupKeyForName(k) || k);

    byCode[row.code] = {
      code: row.code,
      name: row.name,
      perspective: normalizePerspectiveKey(row.perspective),
      unit: row.unit || 'currency',
      polarity: row.polarity || 'maximize',
      description: row.description || '',
      matchNames: names,
      matchKeys: keys,
      weight: 0,
      objective: `Konsolidasi ${row.name}`,
    };
    keys.forEach((k) => {
      if (k) keyToCode[k] = row.code;
    });
  });
  return { byCode, keyToCode };
}

async function resolveMasterCodeForName(dbOrName, maybeName, ctx = {}) {
  // Support legacy sync call: resolveMasterCodeForName(name) — needs DB async now
  if (typeof dbOrName === 'string' || maybeName === undefined) {
    const name = normalizeNameForContext(dbOrName, ctx);
    const key = groupKeyForName(name);
    if (key === RESERVED_CODES['KPI-FIN-01'].groupKey) return 'KPI-FIN-01';
    return null;
  }
  const db = dbOrName;
  const name = normalizeNameForContext(maybeName, ctx);
  const key = groupKeyForName(name);
  if (!key) return null;
  if (key === RESERVED_CODES['KPI-FIN-01'].groupKey) return 'KPI-FIN-01';

  // Kode master selalu diambil dari katalog (match_keys). Dulu kunci O/S Kredit
  // dipaksa ke KPI-IBP-09 padahal kode itu milik konsep lain → master dobel.
  const { keyToCode } = await loadCatalogFromDb(db);
  return keyToCode[key] || null;
}

/**
 * Pastikan nama KPI punya kode master stabil (satu nama konsep = satu kode).
 * Membuat entri master_kpis + baris parent bila belum ada.
 * ctx (unitName/unitType/jabatan) membedakan Laba Bersih cabang/capem vs konsolidasi.
 */
async function ensureMasterCodeForKpi(db, {
  name,
  perspective,
  unit,
  polarity,
  unitName,
  unitType,
  jabatan,
} = {}) {
  await ensureSchema(db);
  const effectiveName = normalizeNameForContext(name, { unitName, unitType, jabatan });
  const key = groupKeyForName(effectiveName);
  if (!key) return null;

  let code = await resolveMasterCodeForName(db, effectiveName, { unitName, unitType, jabatan });
  const persp = key === RESERVED_CODES['KPI-IBP-09'].groupKey
    ? 'internal_process'
    : normalizePerspectiveKey(perspective);
  const displayName = canonicalDisplayName(effectiveName, { forMaster: true });

  // Master yang sudah ada tidak boleh ditimpa satuan/polaritas dari KPI individu.
  if (code && (await getMasterUnit(db, code))) return code;

  if (!code) {
    const { byCode } = await loadCatalogFromDb(db);
    const prefix = PERSPECTIVE_PREFIX[persp] || 'GEN';
    let n = persp === 'financial' ? 2 : 1;
    do {
      code = `KPI-${prefix}-${padCode(n)}`;
      n += 1;
    } while (byCode[code]);
  }

  const labaFamily = isLabaBersihFamily(effectiveName);
  const matchNames = labaFamily
    ? [...new Set([displayName, stripNameSymbols(effectiveName)])]
    : [displayName];
  await ensureMasterParentRow(db, {
    code,
    name: displayName,
    perspective: persp,
    unit: unit || 'currency',
    polarity: polarity || 'maximize',
    matchNames,
    matchKeys: [key],
    description: `Master KPI ${displayName} (${code}) — akumulasi seluruh unit/jabatan`,
    objective: `Konsolidasi ${displayName}`,
  });

  return code;
}

/** Satuan master KPI (percentage/currency/score/number), atau null bila master tidak ada. */
async function getMasterUnit(db, code) {
  if (!code) return null;
  const [rows] = await db.query('SELECT unit FROM master_kpis WHERE code = ? LIMIT 1', [code]);
  if (!rows.length || !rows[0].unit) return null;
  return normalizeUnit(rows[0].unit);
}

/** Meta master (polarity/unit/name) by code. Unit dinormalisasi ke tipe kanonik. */
async function getMasterMeta(db, code) {
  if (!code) return null;
  const [rows] = await db.query(
    'SELECT code, name, polarity, unit, perspective FROM master_kpis WHERE code = ? LIMIT 1',
    [code]
  );
  if (!rows.length) return null;
  const meta = rows[0];
  if (meta.unit) meta.unit = normalizeUnit(meta.unit);
  return meta;
}

/** Index polaritas master: byCode + byName (termasuk match_names). Unit dinormalisasi ke tipe kanonik. */
async function loadMasterPolarityIndex(db) {
  await ensureSchema(db);
  const [rows] = await db.query(
    'SELECT code, name, polarity, unit, perspective, match_names FROM master_kpis'
  );
  const byCode = new Map();
  const byName = new Map();
  for (const m of rows) {
    const code = String(m.code || '').trim().toUpperCase();
    if (code) byCode.set(code, m);
    // Kanonikalisasi unit master: label lama ("Juta Rupiah", "%", "Skor", …) → tipe baku
    m.unitCanon = normalizeUnit(m.unit);
    if (m.unitCanon) m.unit = m.unitCanon;
    const names = new Set([String(m.name || '').trim().toLowerCase()]);
    let aliases = [];
    try {
      aliases = typeof m.match_names === 'string'
        ? JSON.parse(m.match_names || '[]')
        : (m.match_names || []);
    } catch {
      aliases = [];
    }
    if (!Array.isArray(aliases)) aliases = [];
    for (const a of aliases) {
      const n = String(a || '').trim().toLowerCase();
      if (n) names.add(n);
    }
    const gk = groupKeyForName(m.name);
    if (gk) names.add(gk);
    for (const n of names) {
      if (n && !byName.has(n)) byName.set(n, m);
    }
  }
  return { byCode, byName };
}

function resolveMasterForKpi(index, kpi) {
  if (!index || !kpi) return null;
  const code = String(kpi.kpi_code || kpi.parent_kpi_id || '').trim().toUpperCase();
  if (code && index.byCode.has(code)) return index.byCode.get(code);
  const name = String(kpi.name || '').trim().toLowerCase();
  if (name && index.byName.has(name)) return index.byName.get(name);
  const gk = groupKeyForName(kpi.name);
  if (gk && index.byName.has(gk)) return index.byName.get(gk);
  return null;
}

/** Overlay polaritas + satuan dari master ke baris scorecard. */
function applyMasterPolarityToRows(rows, index, { syncUnit = true } = {}) {
  if (!Array.isArray(rows) || !index) return rows || [];
  return rows.map((row) => {
    if (!row || String(row.unit_type || '') === 'master') return row;
    const master = resolveMasterForKpi(index, row);
    if (!master || !master.polarity) return row;
    const next = { ...row, polarity: master.polarity };
    if (syncUnit && master.unit) next.unit = master.unit;
    return next;
  });
}

/**
 * Samakan polaritas DAN satuan semua KPI unit/individu dengan master_kpis.
 * Match: kpi_code / parent_kpi_id, lalu nama / alias.
 * Unit master dinormalisasi ke tipe kanonik (percentage/currency/score/number).
 */
async function syncChildrenPolarityFromMaster(db) {
  const index = await loadMasterPolarityIndex(db);
  const [rows] = await db.query(
    `SELECT id, name, polarity, unit, kpi_code, parent_kpi_id, unit_type
     FROM kpis
     WHERE COALESCE(unit_type, '') <> 'master'`
  );
  let updated = 0;
  let updatedUnit = 0;
  let matched = 0;
  const batch = [];
  for (const r of rows) {
    const master = resolveMasterForKpi(index, r);
    if (!master || !master.polarity) continue;
    matched += 1;
    const child = String(r.polarity || '').trim().toLowerCase();
    const mp = String(master.polarity || '').trim().toLowerCase();
    const childUnit = String(r.unit || '').trim().toLowerCase();
    const masterUnit = String(master.unit || '').trim().toLowerCase();
    const needsUnit = masterUnit && childUnit !== masterUnit;
    if (child === mp && !needsUnit) continue;
    batch.push([master.polarity, masterUnit || null, r.id]);
    if (needsUnit) updatedUnit += 1;
  }
  for (const [polarity, unit, id] of batch) {
    if (unit) {
      await db.query('UPDATE kpis SET polarity = ?, unit = ? WHERE id = ?', [polarity, unit, id]);
    } else {
      await db.query('UPDATE kpis SET polarity = ? WHERE id = ?', [polarity, id]);
    }
    updated += 1;
  }
  return { checked: rows.length, matched, updated, updatedUnit, masters: index.byCode.size };
}

async function ensureMasterParentRow(db, meta) {
  const code = meta.code;
  const [existing] = await db.query('SELECT id FROM kpis WHERE id = ?', [code]);
  if (!existing.length) {
    await db.query(
      `INSERT INTO kpis (
        id, kpi_code, name, perspective, unit, polarity, target, actual, weight,
        unit_name, jabatan, strategy_id, monthly_data, monthly_target, unit_type,
        parent_kpi_id, status, description, formula, objective, is_locked, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, NULL, ?, ?, NULL, ?, 1, 0)`,
      [
        code,
        code,
        meta.name,
        meta.perspective,
        meta.unit || 'currency',
        meta.polarity || 'maximize',
        0,
        0,
        0,
        'Bank SUMUT',
        'Konsolidasi Master',
        JSON.stringify({}),
        JSON.stringify({}),
        'master',
        'Approved',
        String(meta.description || `Master ${code}`).slice(0, 240),
        String(meta.objective || `Konsolidasi ${meta.name}`).slice(0, 250),
      ]
    );
  } else {
    await db.query(
      `UPDATE kpis SET
        kpi_code = ?, name = ?, perspective = ?, unit = ?, polarity = ?,
        unit_name = 'Bank SUMUT', jabatan = 'Konsolidasi Master', unit_type = 'master',
        description = ?, objective = ?, is_locked = 1, parent_kpi_id = NULL
       WHERE id = ?`,
      [
        code,
        meta.name,
        meta.perspective,
        meta.unit || 'currency',
        meta.polarity || 'maximize',
        String(meta.description || `Master ${code}`).slice(0, 240),
        String(meta.objective || `Konsolidasi ${meta.name}`).slice(0, 250),
        code,
      ]
    );
  }

  await db.query(
    `INSERT INTO master_kpis (code, name, perspective, unit, polarity, description, match_names, match_keys, parent_kpi_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       name = VALUES(name),
       perspective = VALUES(perspective),
       unit = VALUES(unit),
       polarity = VALUES(polarity),
       description = VALUES(description),
       match_names = VALUES(match_names),
       match_keys = VALUES(match_keys),
       parent_kpi_id = VALUES(parent_kpi_id)`,
    [
      meta.code,
      meta.name,
      meta.perspective,
      meta.unit || 'currency',
      meta.polarity || 'maximize',
      String(meta.description || `Master ${code}`).slice(0, 240),
      JSON.stringify(meta.matchNames || []),
      JSON.stringify(meta.matchKeys || []),
      code,
    ]
  );

  return meta;
}

/**
 * Bangun katalog master dari semua nama KPI unik di DB.
 * KPI-FIN-01 tetap untuk grup Laba Bersih.
 */
async function buildMasterPlanFromDb(db) {
  const [rows] = await db.query(`
    SELECT name, unit_name, unit_type, jabatan,
      MIN(perspective) AS perspective,
      MIN(unit) AS unit,
      MIN(polarity) AS polarity,
      COUNT(*) AS c
    FROM kpis
    WHERE COALESCE(unit_type, '') <> 'master'
    GROUP BY name, unit_name, unit_type, jabatan
  `);

  // Katalog master lama: grup yang sudah punya master memakai kode yang sama
  // (jangan buat kode baru/duplikat untuk konsep yang sudah ada).
  const { keyToCode: existingKeyToCode, byCode: existingByCode } = await loadCatalogFromDb(db);
  /** @type {Map<string, { groupKey: string, perspective: string, names: Map<string, number>, unit: string, polarity: string, count: number }>} */
  const groups = new Map();

  rows.forEach((row) => {
    const effectiveName = normalizeNameForContext(row.name, {
      unitName: row.unit_name,
      unitType: row.unit_type,
      jabatan: row.jabatan,
    });
    const gKey = groupKeyForName(effectiveName);
    if (!gKey) return;
    const perspective = normalizePerspectiveKey(row.perspective);
    const existing = groups.get(gKey);
    if (!existing) {
      groups.set(gKey, {
        groupKey: gKey,
        perspective,
        names: new Map([[effectiveName, Number(row.c) || 0]]),
        unit: row.unit || 'currency',
        polarity: row.polarity || 'maximize',
        count: Number(row.c) || 0,
      });
    } else {
      existing.names.set(effectiveName, (existing.names.get(effectiveName) || 0) + (Number(row.c) || 0));
      existing.count += Number(row.c) || 0;
      if (!existing.unit && row.unit) existing.unit = row.unit;
    }
  });

  const byPerspective = {
    financial: [],
    customer: [],
    internal_process: [],
    learning_growth: [],
  };

  const CONSOLIDATED_KEY = RESERVED_CODES['KPI-FIN-01'].groupKey;
  groups.forEach((g) => {
    const bucket = byPerspective[g.perspective] || byPerspective.financial;
    // Prefer display name kanonik, atau yang paling sering dipakai
    const topName = [...g.names.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0];
    let displayName = canonicalDisplayName(topName, { forMaster: true });
    if (CANONICAL_DISPLAY_NAMES[g.groupKey]) displayName = CANONICAL_DISPLAY_NAMES[g.groupKey];
    // Master lama: pertahankan satuan & polaritas yang sudah dipakai scorecard
    // (jangan ditimpa MIN() dari anak — bisa mengubah rumus skor yang sedang live).
    const presetMeta = existingByCode[existingKeyToCode[g.groupKey] || ''];
    bucket.push({
      groupKey: g.groupKey,
      name: displayName,
      perspective: g.perspective,
      unit: (presetMeta && presetMeta.unit) || g.unit || 'currency',
      polarity: (presetMeta && presetMeta.polarity) || g.polarity || 'maximize',
      matchNames: [...g.names.keys()],
      matchKeys: [g.groupKey],
      count: g.count,
    });
  });

  Object.values(byPerspective).forEach((list) => {
    list.sort((a, b) => {
      if (a.groupKey === CONSOLIDATED_KEY) return -1;
      if (b.groupKey === CONSOLIDATED_KEY) return 1;
      return a.name.localeCompare(b.name, 'id');
    });
  });

  const plan = [];
  const usedCodes = new Set();

  // Reserve FIN-01 untuk Laba Bersih (Konsolidasi)
  const finList = byPerspective.financial;
  const labaIdx = finList.findIndex((x) => x.groupKey === CONSOLIDATED_KEY);
  if (labaIdx >= 0) {
    const laba = finList.splice(labaIdx, 1)[0];
    plan.push({
      ...laba,
      code: 'KPI-FIN-01',
      description: 'Master KPI Laba Bersih — akumulasi seluruh unit/jabatan',
      objective: 'Meningkatkan Profitabilitas — Konsolidasi Bank SUMUT',
    });
    usedCodes.add('KPI-FIN-01');
  }

  for (const [persp, list] of Object.entries(byPerspective)) {
    const prefix = PERSPECTIVE_PREFIX[persp] || 'GEN';
    let n = persp === 'financial' ? 2 : 1;
    // Hitung nomor tertinggi yang sudah dipakai master lama agar kode baru lanjut (tidak menimpa).
    const [masters] = await db.query('SELECT code FROM master_kpis');
    const usedMasterCodes = new Set(masters.map((m) => String(m.code || '').toUpperCase()));
    const codeTaken = (c) => usedCodes.has(c) || usedMasterCodes.has(c);
    for (const item of list) {
      let code;
      // Grup yang sudah punya master → pakai kode master lama itu sendiri.
      const preset = existingKeyToCode[item.groupKey];
      if (preset && !usedCodes.has(preset)) {
        code = preset;
      } else {
        do {
          code = `KPI-${prefix}-${padCode(n)}`;
          n += 1;
        } while (codeTaken(code));
      }
      usedCodes.add(code);
      plan.push({
        ...item,
        code,
        description: `Master KPI ${item.name} (${code}) — akumulasi seluruh unit/jabatan`.slice(0, 240),
        objective: `Konsolidasi ${item.name}`.slice(0, 250),
      });
    }
  }

  return plan;
}

async function aggregateMasterFromChildren(db, code) {
  const [children] = await db.query(
    `SELECT id, name, target, actual, monthly_data, monthly_target, unit_name, jabatan
     FROM kpis
     WHERE (parent_kpi_id = ? OR kpi_code = ?) AND id <> ? AND COALESCE(unit_type, '') <> 'master'`,
    [code, code, code]
  );

  const monthly_data = sumMonthlyMaps(children, 'monthly_data');
  const monthly_target = sumMonthlyMaps(children, 'monthly_target');
  const target = sumNumericTargets(children);
  const actual = sumActuals(children, monthly_data);

  await db.query(
    `UPDATE kpis SET
      target = ?, actual = ?,
      monthly_data = ?, monthly_target = ?,
      updated_by = 'system:master-aggregate'
     WHERE id = ?`,
    [
      String(target),
      actual,
      JSON.stringify(monthly_data),
      JSON.stringify(monthly_target),
      code,
    ]
  );

  return {
    code,
    childCount: children.length,
    target,
    actual,
    monthly_data,
    monthly_target,
  };
}

async function linkChildrenByPlan(db, plan) {
  const keyToCode = {};
  const keyToName = {};
  plan.forEach((p) => {
    (p.matchKeys || []).forEach((k) => { keyToCode[k] = p.code; });
    (p.matchNames || []).forEach((n) => { keyToCode[groupKeyForName(n)] = p.code; });
    if (p.groupKey) keyToName[p.groupKey] = p.name;
  });

  const [all] = await db.query(
    `SELECT id, name, unit_name, unit_type, jabatan FROM kpis WHERE COALESCE(unit_type, '') <> 'master'`
  );

  let linked = 0;
  let renamed = 0;
  for (const row of all) {
    const effectiveName = normalizeNameForContext(row.name, {
      unitName: row.unit_name,
      unitType: row.unit_type,
      jabatan: row.jabatan,
    });
    const gKey = groupKeyForName(effectiveName);
    const code = keyToCode[gKey];
    if (!code) continue;
    // Samakan ejaan nama scorecard dengan nama master (satu konsep = satu nama)
    const canonical = keyToName[gKey];
    const nextName = canonical && canonical !== String(row.name || '').trim() ? canonical : null;
    if (nextName) {
      await db.query(
        'UPDATE kpis SET parent_kpi_id = ?, kpi_code = ?, name = ? WHERE id = ?',
        [code, code, nextName, row.id]
      );
      renamed += 1;
    } else {
      await db.query(
        'UPDATE kpis SET parent_kpi_id = ?, kpi_code = ? WHERE id = ?',
        [code, code, row.id]
      );
    }
    linked += 1;
  }
  return { linked, renamed, masters: plan.length };
}

/**
 * Lengkapi match_keys/master lama yang masih kosong dari namanya sendiri.
 * Tanpa ini buildMasterPlanFromDb menganggap konsep belum punya master dan
 * membuat kode baru, sehingga jumlah master membengkak.
 */
async function backfillMasterMatchKeys(db) {
  const [rows] = await db.query('SELECT code, name, match_names, match_keys FROM master_kpis');
  let updated = 0;
  for (const row of rows) {
    const key = groupKeyForName(row.name);
    if (!key) continue;
    const storedKeys = parseJsonField(row.match_keys, []);
    const rawKeys = Array.isArray(storedKeys) ? storedKeys.map(String) : [];
    const keys = rawKeys.map((k) => groupKeyForName(k) || k).filter(Boolean);
    const storedNames = parseJsonField(row.match_names, []);
    const names = Array.isArray(storedNames) ? storedNames.map(String) : [];
    const trimmed = String(row.name || '').trim();
    const needsKey = !keys.includes(key);
    const needsName = Boolean(trimmed) && !names.includes(trimmed);
    const keysNormalized = rawKeys.length !== keys.length || rawKeys.some((k, i) => k !== keys[i]);
    if (!needsKey && !needsName && !keysNormalized) continue;
    const nextKeys = needsKey ? [...new Set([...keys, key])] : keys;
    const nextNames = needsName ? [...names, trimmed] : names;
    await db.query(
      'UPDATE master_kpis SET match_keys = ?, match_names = ? WHERE code = ?',
      [JSON.stringify(nextKeys), JSON.stringify(nextNames), row.code]
    );
    updated += 1;
  }
  return { checked: rows.length, updated };
}

/**
 * Hapus master yang tidak ada di rencana katalog (tidak punya anak / duplikat),
 * agar daftar Master KPI sama dengan katalog yang dipakai scorecard.
 */
async function pruneObsoleteMasters(db, keepCodes = []) {
  const keep = new Set((keepCodes || []).map((c) => String(c).toUpperCase()));
  if (!keep.size) return { deleted: 0, detached: 0, skipped: true };

  const [masterRows] = await db.query('SELECT code FROM master_kpis');
  const [kpiMasterRows] = await db.query(
    "SELECT id FROM kpis WHERE COALESCE(unit_type, '') = 'master'"
  );
  const staleCatalog = masterRows
    .map((r) => String(r.code))
    .filter((c) => !keep.has(c.toUpperCase()));
  const staleKpi = kpiMasterRows
    .map((r) => String(r.id))
    .filter((c) => !keep.has(c.toUpperCase()));
  if (!staleCatalog.length && !staleKpi.length) return { deleted: 0, detached: 0 };

  const allStale = [...new Set([...staleCatalog, ...staleKpi])];
  const placeholders = allStale.map(() => '?').join(', ');
  const [detach] = await db.query(
    `UPDATE kpis SET parent_kpi_id = NULL
     WHERE parent_kpi_id IN (${placeholders}) AND id NOT IN (${placeholders})`,
    [...allStale, ...allStale]
  );
  await db.query(
    `UPDATE kpis SET kpi_code = NULL
     WHERE COALESCE(unit_type, '') <> 'master' AND kpi_code IN (${placeholders})`,
    allStale
  );
  if (staleCatalog.length) {
    await db.query(
      `DELETE FROM master_kpis WHERE code IN (${staleCatalog.map(() => '?').join(', ')})`,
      staleCatalog
    );
  }
  if (staleKpi.length) {
    await db.query(
      `DELETE FROM kpis WHERE id IN (${staleKpi.map(() => '?').join(', ')})`,
      staleKpi
    );
  }
  return { deleted: staleCatalog.length, deletedRows: staleKpi.length, detached: detach.affectedRows || 0 };
}

/**
 * Setup semua master KPI dari nama unik di DB + agregasi.
 */
async function setupAllMasterKpis(db, options = {}) {
  // skipSchema dipakai script sync agar seluruh langkah tetap di dalam 1 transaksi
  // (DDL seperti CREATE TABLE IF NOT EXISTS membuat MySQL implicit commit).
  if (!options.skipSchema) await ensureSchema(db);
  const backfill = await backfillMasterMatchKeys(db);
  const plan = await buildMasterPlanFromDb(db);

  for (const meta of plan) {
    await ensureMasterParentRow(db, meta);
  }

  const link = await linkChildrenByPlan(db, plan);
  const aggregates = [];
  for (const meta of plan) {
    aggregates.push(await aggregateMasterFromChildren(db, meta.code));
  }
  // Buang master lama tanpa konsep di katalog agar jumlah Master KPI = katalog scorecard
  const prune = await pruneObsoleteMasters(db, plan.map((p) => p.code));
  return {
    masters: plan.length,
    linked: link.linked,
    renamed: link.renamed || 0,
    backfilled: backfill.updated,
    pruned: prune.deleted || 0,
    aggregates: aggregates.map((a) => ({
      code: a.code,
      childCount: a.childCount,
      target: a.target,
      actual: a.actual,
    })),
  };
}

async function setupMasterKpiFin01(db) {
  // backward-compatible: full setup
  return setupAllMasterKpis(db);
}

async function listMasterKpis(db, { perspective } = {}) {
  await ensureSchema(db);
  let sql = `
    SELECT m.code, m.name, m.perspective, m.unit, m.polarity, m.description, m.match_names, m.match_keys,
           k.target, k.actual, k.monthly_data, k.monthly_target,
           (
             SELECT COUNT(*) FROM kpis c
             WHERE (c.parent_kpi_id = m.code OR c.kpi_code = m.code)
               AND c.id <> m.code
               AND COALESCE(c.unit_type, '') <> 'master'
           ) AS childCount
    FROM master_kpis m
    LEFT JOIN kpis k ON k.id = m.parent_kpi_id
  `;
  const params = [];
  if (perspective && perspective !== 'all') {
    sql += ' WHERE m.perspective = ?';
    params.push(normalizePerspectiveKey(perspective));
  }
  sql += ' ORDER BY m.perspective ASC, m.code ASC';

  const [rows] = await db.query(sql, params);

  return rows.map((row) => ({
    code: row.code,
    name: row.name,
    perspective: normalizePerspectiveKey(row.perspective),
    unit: row.unit,
    polarity: row.polarity,
    description: row.description,
    matchNames: parseJsonField(row.match_names, []),
    matchKeys: parseJsonField(row.match_keys, []),
    target: toNumber(row.target) ?? row.target,
    actual: toNumber(row.actual) ?? 0,
    monthly_data: parseJsonField(row.monthly_data),
    monthly_target: parseJsonField(row.monthly_target),
    childCount: Number(row.childCount) || 0,
  }));
}

async function getMasterDetail(db, code) {
  const [parents] = await db.query('SELECT * FROM kpis WHERE id = ?', [code]);
  if (!parents.length) return null;

  const [metaRows] = await db.query('SELECT * FROM master_kpis WHERE code = ?', [code]);
  const parent = parents[0];
  const [children] = await db.query(
    `SELECT id, name, unit_name, jabatan, target, actual, weight, unit, polarity, perspective,
            monthly_data, monthly_target, kpi_code, parent_kpi_id
     FROM kpis
     WHERE (parent_kpi_id = ? OR kpi_code = ?) AND id <> ? AND COALESCE(unit_type, '') <> 'master'
     ORDER BY unit_name ASC, jabatan ASC, name ASC`,
    [code, code, code]
  );

  return {
    code,
    meta: metaRows[0]
      ? {
        code: metaRows[0].code,
        name: metaRows[0].name,
        perspective: normalizePerspectiveKey(metaRows[0].perspective),
        unit: metaRows[0].unit,
        polarity: metaRows[0].polarity,
        description: metaRows[0].description,
        matchNames: parseJsonField(metaRows[0].match_names, []),
        matchKeys: parseJsonField(metaRows[0].match_keys, []),
      }
      : { code, name: parent.name },
    parent: {
      ...parent,
      monthly_data: parseJsonField(parent.monthly_data),
      monthly_target: parseJsonField(parent.monthly_target),
    },
    childCount: children.length,
    children: children.map((c) => ({
      ...c,
      monthly_data: parseJsonField(c.monthly_data),
      monthly_target: parseJsonField(c.monthly_target),
    })),
  };
}

/**
 * Setelah create/update anak: set kode+parent dari katalog DB, lalu re-agregasi.
 */
async function syncChildMasterLink(db, kpiRow) {
  if (!kpiRow || !kpiRow.id) return null;
  if (String(kpiRow.id).startsWith('KPI-') || kpiRow.unit_type === 'master') return null;

  const code = await resolveMasterCodeForName(db, kpiRow.name, {
    unitName: kpiRow.unit_name,
    unitType: kpiRow.unit_type,
    jabatan: kpiRow.jabatan,
  });
  if (code) {
    const meta = await getMasterMeta(db, code);
    if (meta && meta.polarity) {
      await db.query(
        'UPDATE kpis SET parent_kpi_id = ?, kpi_code = ?, polarity = ? WHERE id = ?',
        [code, code, meta.polarity, kpiRow.id]
      );
    } else {
      await db.query(
        'UPDATE kpis SET parent_kpi_id = ?, kpi_code = ? WHERE id = ?',
        [code, code, kpiRow.id]
      );
    }
    return aggregateMasterFromChildren(db, code);
  }

  if (kpiRow.kpi_code || kpiRow.parent_kpi_id) {
    const prev = kpiRow.kpi_code || kpiRow.parent_kpi_id;
    await db.query(
      'UPDATE kpis SET parent_kpi_id = NULL, kpi_code = NULL WHERE id = ?',
      [kpiRow.id]
    );
    if (prev) return aggregateMasterFromChildren(db, prev);
  }
  return null;
}

async function reaggregateIfChildOrMaster(db, kpiId) {
  if (!kpiId) return null;
  if (String(kpiId).startsWith('KPI-')) {
    return aggregateMasterFromChildren(db, kpiId);
  }
  const [rows] = await db.query(
    'SELECT id, name, kpi_code, parent_kpi_id, unit_type FROM kpis WHERE id = ?',
    [kpiId]
  );
  if (!rows.length) return null;
  const row = rows[0];
  if (row.kpi_code) return aggregateMasterFromChildren(db, row.kpi_code);
  if (row.parent_kpi_id) return aggregateMasterFromChildren(db, row.parent_kpi_id);
  return syncChildMasterLink(db, row);
}

/** @deprecated static catalog — gunakan loadCatalogFromDb */
const MASTER_KPI_CATALOG = {
  'KPI-FIN-01': RESERVED_CODES['KPI-FIN-01'],
};

module.exports = {
  MONTHS,
  MASTER_KPI_CATALOG,
  RESERVED_CODES,
  GROUP_KEY_ALIASES,
  CANONICAL_DISPLAY_NAMES,
  isLabaBersihChildName,
  isCabangCapemContext,
  isLabaBersihFamily,
  normalizeNameForContext,
  groupKeyForName,
  canonicalDisplayName,
  normalizeNameKey,
  stripNameSymbols,
  normalizePerspectiveKey,
  resolveMasterCodeForName,
  ensureMasterCodeForKpi,
  getMasterUnit,
  getMasterMeta,
  loadMasterPolarityIndex,
  resolveMasterForKpi,
  applyMasterPolarityToRows,
  syncChildrenPolarityFromMaster,
  ensureSchema,
  ensureMasterParentRow,
  buildMasterPlanFromDb,
  linkChildrenByPlan,
  backfillMasterMatchKeys,
  pruneObsoleteMasters,
  aggregateMasterFromChildren,
  setupMasterKpiFin01,
  setupAllMasterKpis,
  listMasterKpis,
  getMasterDetail,
  syncChildMasterLink,
  reaggregateIfChildOrMaster,
  loadCatalogFromDb,
  parseJsonField,
};
