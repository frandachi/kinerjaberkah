/**
 * Import KPI Individu Pemimpin Divisi Manajemen Risiko dari DMR.xlsx,
 * lalu sync KPI Unit dari pemimpin.
 *
 * Usage (di server): node scripts/import-dmr-individu.cjs [path-xlsx]
 */
const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');
const db = require('../db');
const { syncKpiUnitFromPemimpin } = require('../lib/sync-kpi-unit-from-pemimpin');
const { normalizeUnit } = require('../lib/kpi-scoring');

const UNIT_NAME = 'Divisi Manajemen Risiko';
const JABATAN = 'Pemimpin Divisi Manajemen Risiko';
const PIC_NAME = 'Zulfan Kurniawan';

const MONTH_PAIRS = [
  ['Jan', 8, 9],
  ['Feb', 10, 11],
  ['Mar', 12, 13],
  ['Apr', 14, 15],
  ['Mei', 16, 17],
  ['Jun', 18, 19],
  ['Jul', 20, 21],
  ['Ags', 22, 23],
  ['Sep', 24, 25],
  ['Okt', 26, 27],
  ['Nov', 28, 29],
  ['Des', 30, 31],
];

function mapPerspective(p) {
  const s = String(p || '')
    .trim()
    .toLowerCase();
  if (!s) return null;
  if (s.startsWith('finan')) return 'financial';
  if (s.startsWith('customer') || s.includes('pelanggan')) return 'customer';
  if (s.includes('internal') || s.includes('proses') || s.includes('bisnis')) return 'internal_process';
  if (s.includes('learning') || s.includes('growth') || s.includes('pembelajaran')) return 'learning_growth';
  return s;
}

function mapPolarity(p) {
  const s = String(p || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
  if (!s) return 'maximize';
  if (s.includes('minimize_c') || s === 'minimize_c') return 'minimize_c';
  if (s.includes('minimize_b') || s === 'minimize_b') return 'minimize_b';
  if (s.includes('minimize_a') || s === 'minimize_a' || s === 'minimize') return 'minimize_a';
  if (s.includes('maximize_c') || s === 'maximize_c') return 'maximize_c';
  if (s.includes('maximize_b') || s === 'maximize_b') return 'maximize_b';
  if (s.includes('maximize_a') || s === 'maximize_a' || s === 'maximize') return 'maximize_a';
  // "Minimize A" style
  if (/minimize.*c/.test(s)) return 'minimize_c';
  if (/minimize.*b/.test(s)) return 'minimize_b';
  if (/minimize/.test(s)) return 'minimize_a';
  if (/maximize.*c/.test(s)) return 'maximize_c';
  if (/maximize.*b/.test(s)) return 'maximize_b';
  if (/maximize/.test(s)) return 'maximize_a';
  return 'maximize';
}

function mapSatuan(ukuran, kpiName) {
  const raw = String(ukuran || '').trim();
  const u = raw.toLowerCase();
  const n = String(kpiName || '').toLowerCase();
  // NPL/NPF di file kadang berlabel Juta Rupiah padahal nilai persen
  if (/npl|npf/.test(n)) return '%';
  // Indeks peringkat (Profil/GCG/Rentabilitas/Permodalan)
  if (/perbaikan indeks|profil risiko/.test(n) || u.includes('peringkat')) return 'Peringkat';
  if (u.includes('%') || u.includes('persen')) return raw || '%';
  if (u.includes('indeks') || u.includes('skor')) return raw || 'Indeks';
  if (u.includes('rupiah') || u.includes('juta') || u.includes('rp')) return raw || 'Juta Rupiah';
  if (raw) return raw;
  return 'Angka';
}

/** Parse angka dari Excel (EU/US/% teks). */
function parseNum(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  let s = String(raw).trim();
  if (!s || /^null$/i.test(s)) return null;
  s = s.replace(/%/g, '').trim();
  // "6,356,524,635,71" atau "6.356.524.635,71"
  if (/^\d{1,3}([.,]\d{3})+([.,]\d+)?$/.test(s)) {
    const lastComma = s.lastIndexOf(',');
    const lastDot = s.lastIndexOf('.');
    if (lastComma > lastDot) {
      // EU / koma-ribuan: bagian setelah koma terakhir = desimal
      const parts = s.split(',');
      const dec = parts.pop();
      s = parts.join('').replace(/\./g, '') + '.' + dec;
    } else {
      // US: , ribuan, . desimal
      s = s.replace(/,/g, '');
    }
  } else if (s.includes(',') && s.includes('.')) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if ((s.match(/,/g) || []).length > 1) {
    const parts = s.split(',');
    const dec = parts.pop();
    s = parts.join('') + '.' + dec;
  } else {
    s = s.replace(/\s/g, '').replace(/,/g, '.');
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return n;
}

function isTextTarget(raw) {
  if (raw == null || raw === '') return false;
  if (typeof raw === 'number') return false;
  const s = String(raw).trim();
  if (!s) return false;
  if (parseNum(s) != null && !/[a-zA-Z]/.test(s.replace(/[rpRP%.,\s]/g, ''))) return false;
  return /[a-zA-Z]/.test(s);
}

function normalizeBySatuan(val, satuan, { isTarget = false } = {}) {
  if (val == null || val === '') return null;
  if (typeof val === 'string' && isTextTarget(val)) return String(val).trim();
  let n = typeof val === 'number' ? val : parseNum(val);
  if (n == null || !Number.isFinite(n)) {
    if (isTarget && val != null && String(val).trim()) return String(val).trim();
    return null;
  }
  const kind = normalizeUnit(satuan);
  // currency Juta Rupiah: nilai absolut rupiah → juta
  if (kind === 'currency' && Math.abs(n) >= 10000) {
    n = n / 1e6;
  }
  // percentage tersimpan sebagai fraksi 0–1 → persen 0–100
  if (kind === 'percentage' && Math.abs(n) > 0 && Math.abs(n) <= 1) {
    n = n * 100;
  }
  // bundar wajar
  const rounded = Math.round(n * 1e6) / 1e6;
  return rounded;
}

function parseSheet(filePath) {
  const wb = xlsx.readFile(filePath);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = xlsx.utils.sheet_to_json(ws, { header: 1, defval: null });
  const kpis = [];
  let perspective = 'financial';
  let sort = 0;
  for (let i = 5; i < rows.length; i++) {
    const row = rows[i];
    if (!row) continue;
    const name = row[4] != null ? String(row[4]).trim() : '';
    if (!name) continue;
    const pers = mapPerspective(row[3]);
    if (pers) perspective = pers;
    const ukuran = row[5];
    const bobot = parseNum(row[6]);
    const targetRaw = row[7];
    const polarity = mapPolarity(row[32]);
    const satuan = mapSatuan(ukuran, name);
    sort += 1;

    const monthly_data = {};
    const monthly_target = {};
    for (const [mo, ciR, ciT] of MONTH_PAIRS) {
      const r = normalizeBySatuan(row[ciR], satuan);
      const t = normalizeBySatuan(row[ciT], satuan, { isTarget: true });
      if (r != null) monthly_data[mo] = r;
      if (t != null) monthly_target[mo] = t;
    }

    let target;
    if (isTextTarget(targetRaw)) {
      target = String(targetRaw).trim();
    } else {
      target = normalizeBySatuan(targetRaw, satuan, { isTarget: true });
      if (target == null) target = '';
      else target = String(target);
    }

    kpis.push({
      name,
      perspective,
      unit: satuan,
      polarity,
      weight: bobot != null ? bobot : 0,
      target,
      actual: '',
      monthly_data,
      monthly_target,
      sort_order: sort,
      description: ukuran ? `UKURAN: ${ukuran}` : null,
    });
  }
  return kpis;
}

async function main() {
  const fileArg = process.argv[2];
  const candidates = [
    fileArg,
    path.join(__dirname, '../../DMR.xlsx'),
    path.join(process.cwd(), 'DMR.xlsx'),
    path.join(process.env.HOME || '', 'kinerjaberkah/DMR.xlsx'),
    path.join(process.env.HOME || '', 'public_html/kinerjaberkah/DMR.xlsx'),
  ].filter(Boolean);

  const filePath = candidates.find((p) => fs.existsSync(p));
  if (!filePath) {
    console.error('DMR.xlsx tidak ditemukan. Coba:', candidates.join(' | '));
    process.exit(1);
  }
  console.log('FILE', filePath);

  const parsed = parseSheet(filePath);
  if (!parsed.length) {
    console.error('Tidak ada baris KPI di Excel');
    process.exit(1);
  }
  console.log('PARSED', parsed.length);
  parsed.forEach((k) => {
    console.log(
      '-',
      k.sort_order,
      k.name.slice(0, 48),
      '|',
      k.unit,
      '|',
      k.weight,
      '|',
      k.target,
      '|',
      k.polarity,
      '| Jan',
      k.monthly_data.Jan,
      '/',
      k.monthly_target.Jan
    );
  });

  const bobot = parsed.reduce((s, k) => s + (Number(k.weight) || 0), 0);
  if (Math.abs(bobot - 100) > 0.05) {
    console.warn('WARNING bobot total', bobot);
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Backup ids
    const [old] = await conn.query(
      `SELECT id, name, weight, target, unit FROM kpis
       WHERE COALESCE(unit_type,'')='pegawai' AND unit_name=? AND jabatan=?`,
      [UNIT_NAME, JABATAN]
    );
    console.log('OLD_ROWS', old.length);

    const [del] = await conn.query(
      `DELETE FROM kpis WHERE COALESCE(unit_type,'')='pegawai' AND unit_name=? AND jabatan=?`,
      [UNIT_NAME, JABATAN]
    );
    console.log('DELETED_INDIVIDU', del.affectedRows || 0);

    const [cols] = await conn.query('SHOW COLUMNS FROM kpis');
    const colSet = new Set(cols.map((c) => c.Field));

    let n = 0;
    const values = parsed.map((k) => {
      const id = `kpi_dmr_${Date.now()}_${n}_${Math.floor(Math.random() * 1e6)}`;
      n += 1;
      const row = {
        id,
        name: k.name,
        perspective: k.perspective,
        unit: k.unit,
        polarity: k.polarity,
        target: k.target,
        actual: k.actual,
        weight: k.weight,
        unit_name: UNIT_NAME,
        jabatan: JABATAN,
        strategy_id: null,
        monthly_data: JSON.stringify(k.monthly_data),
        monthly_target: JSON.stringify(k.monthly_target),
        unit_type: 'pegawai',
        status: 'Active',
        description: k.description,
        formula: null,
        objective: null,
        sort_order: k.sort_order,
        pic: PIC_NAME,
        kpi_code: null,
        parent_kpi_id: null,
      };
      return row;
    });

    const fields = Object.keys(values[0]).filter((f) => colSet.has(f));
    await conn.query(`INSERT INTO kpis (${fields.join(',')}) VALUES ?`, [
      values.map((row) => fields.map((f) => row[f])),
    ]);
    console.log('INSERTED_INDIVIDU', values.length);

    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }

  console.log('SYNC_UNIT...');
  const sync = await syncKpiUnitFromPemimpin(db);
  console.log('SYNC_DONE', {
    deleted: sync.deleted,
    deletedUpload: sync.deletedUpload,
    inserted: sync.inserted,
    unitCount: sync.unitCount,
  });

  const dmrUnit = (sync.units || []).filter((u) => /manajemen risiko/i.test(u.unit_name) && /pemimpin divisi/i.test(u.jabatan));
  console.log('DMR_UNIT', dmrUnit);

  // verify
  const [check] = await db.query(
    `SELECT name, unit, weight, target, polarity FROM kpis
     WHERE pic='from-individu-pemimpin' AND unit_name=? AND jabatan=?
     ORDER BY sort_order`,
    [UNIT_NAME, JABATAN]
  );
  console.log('VERIFY_UNIT_SYNC');
  check.forEach((r) => console.log(' ', r.name.slice(0, 40), r.unit, r.weight, r.target, r.polarity));

  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
