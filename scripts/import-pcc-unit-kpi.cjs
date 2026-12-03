#!/usr/bin/env node
/**
 * Import KPI Unit "Project Team Corporate Culture & Service" (PCC) dari Excel
 * "Upload Ulang - PCC.xlsx" dan rapikan klasifikasi unit_type.
 *
 * Masalah yang diperbaiki:
 *  - Unit ini muncul di DUA tempat (Divisi & Project) karena sebagian baris
 *    di tabel `kpis` ber-unit_type 'divisi' sementara sisanya 'project'.
 *  - KPI di tab Project tidak lengkap (bobot tidak 100 / ada baris nyasar).
 *
 * Aksi:
 *  1. Hapus KPI unit ini yang unit_type-nya BUKAN 'project' (baris divisi nyasar).
 *  2. Hapus KPI 'project' yang tidak ada di Excel (baris inkomplit/duplikat).
 *  3. Upsert 11 KPI resmi dari Excel (id tetap bila sudah ada → data tidak hilang).
 *
 * Pemakaian:
 *   node scripts/import-pcc-unit-kpi.cjs [--apply] [--xlsx=<path>]
 *   Tanpa --apply = dry-run (hanya laporan).
 */
const path = require('path');

const APPLY = process.argv.includes('--apply');
const XLSX_ARG = (process.argv.find((a) => a.startsWith('--xlsx=')) || '').split('=')[1];
const XLSX_PATH = XLSX_ARG || path.join(__dirname, '..', 'Upload Ulang - PCC.xlsx');

const UNIT_NAME = 'Project Team Corporate Culture & Service';
const UNIT_CODE = 'UK-001';
const UNIT_TYPE = 'project';

const SERVER_DIR = path.join(__dirname, '..', 'server');
require(path.join(SERVER_DIR, 'node_modules', 'dotenv')).config({ path: path.join(SERVER_DIR, '.env'), quiet: true });
const db = require(path.join(SERVER_DIR, 'db'));

const pool = typeof db.promise === 'function' ? db.promise() : db.pool.promise();

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
const XLSX_MONTH_COLS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Aug', 'Sept', 'Okt', 'Nov', 'Des'];
const XLSX_TO_APP = { Jan: 'Jan', Feb: 'Feb', Mar: 'Mar', Apr: 'Apr', Mei: 'Mei', Jun: 'Jun', Jul: 'Jul', Aug: 'Ags', Sept: 'Sep', Okt: 'Okt', Nov: 'Nov', Des: 'Des' };

const PERSPECTIVE_MAP = {
  financial: 'financial',
  customer: 'customer',
  'internal bisnis proses': 'internal_process',
  'internal process': 'internal_process',
  'internal business process': 'internal_process',
  'learning & growth': 'learning_growth',
  'learning and growth': 'learning_growth',
};

/** Normalisasi nama untuk pencocokan baris lama vs Excel. */
function normName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\(konsolidasi\)/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Atribut yang sudah disepakati untuk unit PCC (sumber: docs/kpi_unit_divisi_db.json —
 * hasil validasi KPI Unit vs Divisi). Dipakai lebih dulu daripada inferensi nama,
 * supaya polaritas & satuan tidak pernah salah tebak.
 */
const KNOWN_ATTRS = {
  'ebitda per karyawan': { polarity: 'maximize_a', unit: 'currency' },
  'nilai kepuasan pelanggan sangat baik': { polarity: 'maximize_c', unit: 'percentage' },
  'tingkat referensi nasabah': { polarity: 'maximize_a', unit: 'percentage' },
  'service improvement implementation': { polarity: 'maximize_b', unit: 'percentage' },
  'pelanggaran kode etik fraud': { polarity: 'minimize_a', unit: 'percentage' },
  'pelaksanaan program internal service quality isq': { polarity: 'maximize_b', unit: 'percentage' },
  'leader as culture architect': { polarity: 'maximize_c', unit: 'score' },
  'realisasi program kerja rbb divisi sesuai timeline': { polarity: 'maximize_b', unit: 'percentage' },
  'penyelesaian tindak lanjut temuan sesuai komitmen': { polarity: 'maximize_b', unit: 'percentage' },
  'culture implementation index': { polarity: 'maximize_c', unit: 'score' },
  'employee integrity index': { polarity: 'maximize_c', unit: 'score' },
};

/**
 * Polaritas: pakai atribut terkurasi bila ada; jika tidak, ikuti makna indikator.
 */
function polarityFor(name, measure) {
  const known = KNOWN_ATTRS[normName(name)];
  if (known) return known.polarity;
  const n = String(name || '').toLowerCase();
  if (/pelanggaran|fraud|cost of|npl|kkb|deviasi|keluhan/.test(n)) return 'minimize';
  if (/indeks|index|skor|score/.test(String(measure || '').toLowerCase())) return 'maximize_c';
  return 'maximize_a';
}

/** Satuan kolom `unit` pada tabel kpis. */
function unitFor(name, measure) {
  const known = KNOWN_ATTRS[normName(name)];
  if (known && known.unit) return known.unit;
  const m = String(measure || '').toLowerCase();
  if (m.includes('juta rupiah') || m.includes('rupiah')) return 'currency';
  if (m.includes('%')) return 'percentage';
  if (m.includes('indeks') || m.includes('skor')) return 'score';
  if (m.includes('hari')) return 'day';
  return 'index';
}

function toNum(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).trim().replace(/\s/g, '');
  if (!s) return null;
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
  return Number.isFinite(n) ? n : null;
}

function readExcel() {
  let XLSX;
  try {
    XLSX = require(path.join(SERVER_DIR, 'node_modules', 'xlsx'));
  } catch (e) {
    XLSX = require('xlsx');
  }
  const wb = XLSX.readFile(XLSX_PATH);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });

  const items = [];
  let perspective = '';
  for (let i = 4; i < rows.length; i++) {
    const r = rows[i] || [];
    const name = String(r[3] || '').trim();
    if (!name) continue;
    if (String(r[2] || '').trim()) perspective = String(r[2]).trim();

    const monthlyData = {};
    const monthlyTarget = {};
    XLSX_MONTH_COLS.forEach((xm, mi) => {
      const appMonth = XLSX_TO_APP[xm];
      if (!appMonth) return;
      const real = toNum(r[7 + mi * 2]);
      const tgt = toNum(r[8 + mi * 2]);
      if (real !== null) monthlyData[appMonth] = real;
      if (tgt !== null) monthlyTarget[appMonth] = tgt;
    });

    const measure = String(r[4] || '').trim();
    items.push({
      code: String(r[0] || '').trim() || UNIT_CODE,
      name,
      perspective: PERSPECTIVE_MAP[perspective.toLowerCase()] || 'internal_process',
      perspectiveLabel: perspective,
      measure,
      unit: unitFor(name, measure),
      weight: toNum(r[5]) || 0,
      target: toNum(r[6]),
      polarity: polarityFor(name, measure),
      monthlyData,
      monthlyTarget,
    });
  }
  return items;
}

async function main() {
  const items = readExcel();
  const weightTotal = items.reduce((s, k) => s + k.weight, 0);

  console.log('=== IMPORT KPI UNIT PCC ===');
  console.log('Mode        :', APPLY ? 'APPLY (menulis ke DB)' : 'DRY-RUN');
  console.log('Sumber      :', XLSX_PATH);
  console.log('Unit        :', UNIT_NAME, '| unit_type =', UNIT_TYPE);
  console.log('Baris Excel :', items.length, '| total bobot:', weightTotal);
  console.log('');

  // --- 1. Baris lama di DB ---
  const [existing] = await pool.query(
    'SELECT id, kpi_code, name, unit_name, unit_type, perspective, unit, weight, target, polarity, status, monthly_data, monthly_target FROM kpis WHERE unit_name = ? ORDER BY unit_type, id',
    [UNIT_NAME]
  );
  console.log(`Baris lama di DB: ${existing.length}`);
  existing.forEach((r) => {
    let md = {};
    try {
      md = r.monthly_data ? (typeof r.monthly_data === 'string' ? JSON.parse(r.monthly_data) : r.monthly_data) : {};
    } catch (_) {}
    const filled = Object.keys(md || {}).filter((k) => md[k] !== null && md[k] !== '').length;
    console.log(`  - ${r.id} | ${r.unit_type} | w=${r.weight} | t=${r.target} | bulan=${filled} | ${r.name}`);
  });
  console.log('');

  // --- 2. Klasifikasi baris ---
  const keep = [];
  const removeWrongType = []; // unit_type bukan 'project' → duplikat di Divisi
  const removeOrphans = []; // unit_type 'project' tapi tidak ada di Excel

  const excelKeys = new Map(items.map((k) => [normName(k.name), k]));

  for (const row of existing) {
    const ut = String(row.unit_type || '').toLowerCase();
    if (ut !== UNIT_TYPE) {
      removeWrongType.push(row);
      continue;
    }
    const key = normName(row.name);
    if (!excelKeys.has(key)) {
      removeOrphans.push(row);
      continue;
    }
    keep.push(row);
  }

  console.log('RENCANA PERBAIKAN:');
  console.log(`  [A] Reklasifikasi/hapus baris unit_type salah (bukan '${UNIT_TYPE}'): ${removeWrongType.length}`);
  removeWrongType.forEach((r) => console.log(`       x ${r.id} (unit_type=${r.unit_type}) ${r.name}`));
  console.log(`  [B] Hapus baris project yang tidak ada di Excel (inkomplit/duplikat): ${removeOrphans.length}`);
  removeOrphans.forEach((r) => console.log(`       x ${r.id} w=${r.weight} ${r.name}`));
  console.log(`  [C] Baris dipertahankan & di-update dari Excel: ${keep.length}`);
  keep.forEach((r) => console.log(`       ~ ${r.id} → ${r.name}`));
  console.log('');

  // Baris lama yang namanya cocok: pakai id-nya agar data historis (evidence/komentar) tetap terkait.
  const keepByKey = new Map(keep.map((r) => [normName(r.name), r]));
  const inserts = [];
  const updates = [];

  items.forEach((k, idx) => {
    const old = keepByKey.get(normName(k.name));
    if (old) {
      updates.push({ ...k, id: old.id, sortOrder: idx, oldWeight: Number(old.weight), oldTarget: old.target });
    } else {
      inserts.push({ ...k, id: `kpi_unit_pcc_${Date.now()}_${idx}`, sortOrder: idx });
    }
  });

  console.log(`AKSI DATA: ${updates.length} update, ${inserts.length} insert, ${removeWrongType.length + removeOrphans.length} delete`);
  console.log('');

  if (!APPLY) {
    console.log('DRY-RUN selesai. Jalankan dengan --apply untuk menulis ke DB.');
    await pool.end();
    return;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const toDelete = [...removeWrongType, ...removeOrphans];
    for (const row of toDelete) {
      // Bersihkan referensi turunan agar tidak ada data menggantung.
      await conn.query('UPDATE kpis SET parent_kpi_id = NULL WHERE parent_kpi_id = ?', [row.id]).catch(() => {});
      await conn.query('DELETE FROM kpi_team_comments WHERE kpi_id = ?', [row.id]).catch(() => {});
      await conn.query('DELETE FROM kpis WHERE id = ?', [row.id]);
    }
    if (toDelete.length) console.log(`Terhapus ${toDelete.length} baris KPI duplikat/inkomplit.`);

    for (const k of updates) {
      await conn.query(
        `UPDATE kpis SET kpi_code=?, name=?, perspective=?, unit=?, polarity=?, target=?, weight=?,
                unit_name=?, unit_type=?, monthly_data=?, monthly_target=?, sort_order=?, status=COALESCE(status,'Draft')
         WHERE id=?`,
        [
          k.code || UNIT_CODE,
          k.name,
          k.perspective,
          k.unit,
          k.polarity,
          k.target === null ? null : String(k.target),
          k.weight,
          UNIT_NAME,
          UNIT_TYPE,
          JSON.stringify(k.monthlyData),
          JSON.stringify(k.monthlyTarget),
          k.sortOrder,
          k.id,
        ]
      );
    }
    if (updates.length) console.log(`Ter-update ${updates.length} baris KPI dari Excel.`);

    for (const k of inserts) {
      await conn.query(
        `INSERT INTO kpis (id, kpi_code, name, perspective, unit, polarity, target, actual, weight,
                           unit_name, jabatan, strategy_id, manual_indeks, monthly_data, monthly_target,
                           unit_type, parent_kpi_id, status, description, formula, objective,
                           created_by, is_locked, sort_order)
         VALUES (?,?,?,?,?,?,?,0,?,?,?,NULL,NULL,?,?,?,NULL,'Draft',NULL,NULL,NULL,?,0,?)`,
        [
          k.id,
          k.code || UNIT_CODE,
          k.name,
          k.perspective,
          k.unit,
          k.polarity,
          k.target === null ? null : String(k.target),
          k.weight,
          UNIT_NAME,
          'Pemimpin Project',
          JSON.stringify(k.monthlyData),
          JSON.stringify(k.monthlyTarget),
          UNIT_TYPE,
          'import-pcc-unit-kpi',
          k.sortOrder,
        ]
      );
    }
    if (inserts.length) console.log(`Ter-insert ${inserts.length} baris KPI baru.`);

    await conn.commit();
    console.log('COMMIT OK.');
  } catch (err) {
    await conn.rollback();
    console.error('ROLLBACK — gagal:', err.message);
    process.exitCode = 1;
  } finally {
    conn.release();
  }

  // --- 3. Verifikasi akhir ---
  const [after] = await pool.query(
    'SELECT unit_type, COUNT(*) n, SUM(weight) bobot FROM kpis WHERE unit_name = ? GROUP BY unit_type',
    [UNIT_NAME]
  );
  console.log('\nVERIFIKASI (group by unit_type):', JSON.stringify(after));
  const [rows] = await pool.query(
    'SELECT kpi_code, name, perspective, weight, target, polarity FROM kpis WHERE unit_name = ? ORDER BY sort_order',
    [UNIT_NAME]
  );
  console.log(`Total KPI unit ini: ${rows.length}`);
  rows.forEach((r) => console.log(`  ✓ ${r.kpi_code} | ${r.perspective} | w${r.weight} | t${r.target} | ${r.polarity} | ${r.name}`));

  await pool.end();
}

main().catch(async (e) => {
  console.error('FATAL:', e.message);
  try {
    await pool.end();
  } catch (_) {}
  process.exit(1);
});
