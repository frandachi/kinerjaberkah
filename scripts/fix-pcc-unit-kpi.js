#!/usr/bin/env node
/* eslint-disable */
/**
 * Perbaiki KPI Unit "Project Team Corporate Culture & Service" (PCC) di PRODUCTION.
 *
 * Masalah:
 *  - Unit ini muncul di 2 tempat karena sebagian baris kpis ber-unit_type 'divisi'
 *    sedangkan yang lain 'project'.
 *  - KPI di tab Project tidak lengkap (bobot < 100, ada baris nyasar/duplikat).
 *
 * Solusi:
 *  1. Hapus baris unit ini yang unit_type != project (duplikat di Divisi).
 *  2. Hapus baris project yang tidak ada di Excel (inkomplit / nama beda ejaan).
 *  3. Upsert 11 KPI dari "Upload Ulang - PCC.xlsx" (id lama dipertahankan bila namanya cocok).
 *
 * Jalankan: node fix-pcc-unit-kpi.js          (dry-run)
 *           node fix-pcc-unit-kpi.js --apply  (tulis ke DB)
 */
const path = require('path');
const APPLY = process.argv.includes('--apply');
const SERVER_DIR = __dirname;
require(path.join(SERVER_DIR, 'node_modules', 'dotenv')).config({ path: path.join(SERVER_DIR, '.env'), quiet: true });
const db = require(path.join(SERVER_DIR, 'db'));
const pool = db.pool.promise();

const UNIT_NAME = 'Project Team Corporate Culture & Service';
const UNIT_CODE = 'UK-001';
const UNIT_TYPE = 'project';
const JABATAN = 'Pemimpin Project';

const EXCEL = [
  {"key":"ebitda per karyawan","name":"EBITDA per Karyawan","perspective":"financial","weight":5,"target":386796,"polarity":"maximize_a","unit":"currency","md":{"Jan":19911,"Feb":44471,"Mar":85147,"Apr":105631,"Mei":142155,"Jun":171645,"Jul":199222,"Ags":236295,"Sep":290150,"Okt":309630},"mt":{"Jan":14106,"Feb":41230,"Mar":79486,"Apr":102257,"Mei":138696,"Jun":165247,"Jul":205813,"Ags":231381,"Sep":266983,"Okt":302875,"Nov":341220,"Des":386796}},
  {"key":"nilai kepuasan pelanggan sangat baik","name":"Nilai Kepuasan Pelanggan Sangat Baik","perspective":"customer","weight":10,"target":85,"polarity":"maximize_c","unit":"percentage","md":{"Jan":85,"Feb":85,"Mar":85,"Apr":85,"Mei":85,"Jun":85,"Jul":85,"Ags":85,"Sep":93.2,"Okt":94.6},"mt":{"Jan":85,"Feb":85,"Mar":85,"Apr":85,"Mei":85,"Jun":85,"Jul":85,"Ags":85,"Sep":85,"Okt":85,"Nov":85,"Des":85}},
  {"key":"tingkat referensi nasabah","name":"Tingkat Referensi Nasabah","perspective":"customer","weight":10,"target":85,"polarity":"maximize_a","unit":"percentage","md":{"Jan":85,"Feb":85,"Mar":85,"Apr":85,"Mei":85,"Jun":85,"Jul":85,"Ags":85,"Sep":92,"Okt":94},"mt":{"Jan":85,"Feb":85,"Mar":85,"Apr":85,"Mei":85,"Jun":85,"Jul":85,"Ags":85,"Sep":85,"Okt":85,"Nov":85,"Des":85}},
  {"key":"service improvement implementation","name":"Service Improvement Implementation","perspective":"internal_process","weight":5,"target":90,"polarity":"maximize_b","unit":"percentage","md":{"Jan":100,"Feb":100,"Mar":100,"Apr":100,"Mei":100,"Jun":100,"Jul":100,"Ags":100,"Sep":100,"Okt":100},"mt":{"Jan":90,"Feb":90,"Mar":90,"Apr":90,"Mei":90,"Jun":90,"Jul":90,"Ags":90,"Sep":90,"Okt":90,"Nov":90,"Des":90}},
  {"key":"pelanggaran kode etik fraud","name":"Pelanggaran Kode Etik & Fraud","perspective":"internal_process","weight":10,"target":36,"polarity":"minimize_a","unit":"percentage","md":{"Jan":0,"Feb":0,"Mar":1,"Apr":2,"Mei":7,"Jun":53,"Jul":65,"Ags":70,"Sep":72,"Okt":72},"mt":{"Jan":4,"Feb":8,"Mar":12,"Apr":16,"Mei":20,"Jun":24,"Jul":28,"Ags":32,"Sep":36,"Okt":42,"Nov":50,"Des":57}},
  {"key":"pelaksanaan program internal service quality isq","name":"Pelaksanaan Program Internal Service Quality (ISQ)","perspective":"internal_process","weight":10,"target":100,"polarity":"maximize_b","unit":"percentage","md":{"Jan":100,"Feb":100,"Mar":100,"Apr":100,"Mei":100,"Jun":100,"Jul":100,"Ags":100,"Sep":100,"Okt":100},"mt":{"Jan":100,"Feb":100,"Mar":100,"Apr":100,"Mei":100,"Jun":100,"Jul":100,"Ags":100,"Sep":100,"Okt":100,"Nov":100,"Des":100}},
  {"key":"leader as culture architect","name":"Leader as Culture Architect","perspective":"internal_process","weight":15,"target":3,"polarity":"maximize_c","unit":"score","md":{"Jan":4.29,"Feb":4.29,"Mar":4.29,"Apr":4.29,"Mei":4.29,"Jun":4,"Jul":4.29,"Ags":4.29,"Sep":4.4,"Okt":4.4},"mt":{"Jan":3,"Feb":3,"Mar":3,"Apr":3,"Mei":3,"Jun":3,"Jul":3,"Ags":3,"Sep":3,"Okt":3,"Nov":3,"Des":3}},
  {"key":"realisasi program kerja rbb divisi sesuai timeline","name":"Realisasi Program Kerja RBB Divisi Sesuai Timeline","perspective":"internal_process","weight":10,"target":95,"polarity":"maximize_b","unit":"percentage","md":{"Jan":100,"Feb":80,"Mar":100,"Apr":100,"Mei":80,"Jun":80,"Jul":80,"Ags":80,"Sep":90,"Okt":90},"mt":{"Jan":95,"Feb":95,"Mar":95,"Apr":95,"Mei":95,"Jun":95,"Jul":95,"Ags":95,"Sep":95,"Okt":95,"Nov":95,"Des":95}},
  {"key":"penyelesaian tindak lanjut temuan sesuai komitmen","name":"Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen","perspective":"internal_process","weight":5,"target":100,"polarity":"maximize_b","unit":"percentage","md":{"Jan":90,"Feb":90,"Mar":90,"Apr":90,"Mei":90,"Jun":90,"Jul":90,"Ags":90,"Sep":90,"Okt":100},"mt":{"Jan":100,"Feb":100,"Mar":100,"Apr":100,"Mei":100,"Jun":100,"Jul":100,"Ags":100,"Sep":100,"Okt":100,"Nov":100,"Des":100}},
  {"key":"culture implementation index","name":"Culture Implementation Index","perspective":"learning_growth","weight":15,"target":3,"polarity":"maximize_c","unit":"score","md":{"Jan":3,"Feb":3,"Mar":3,"Apr":3,"Mei":3,"Jun":3.33,"Jul":3.33,"Ags":3.33,"Sep":3.36,"Okt":3},"mt":{"Jan":3,"Feb":3,"Mar":3,"Apr":3,"Mei":3,"Jun":3,"Jul":3,"Ags":3,"Sep":3,"Okt":3,"Nov":3,"Des":3}},
  {"key":"employee integrity index","name":"Employee Integrity Index","perspective":"learning_growth","weight":5,"target":3,"polarity":"maximize_c","unit":"score","md":{"Jan":3,"Feb":3,"Mar":3,"Apr":3,"Mei":3,"Jun":3,"Jul":3,"Ags":3,"Sep":3.36,"Okt":3},"mt":{"Jan":3,"Feb":3,"Mar":3,"Apr":3,"Mei":3,"Jun":3,"Jul":3,"Ags":3,"Sep":3,"Okt":3,"Nov":3,"Des":3}}
];

function normName(s) {
  return String(s || '').toLowerCase().replace(/\(konsolidasi\)/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

(async () => {
  console.log('=== FIX KPI UNIT PCC @ PRODUCTION ===');
  console.log('Mode:', APPLY ? 'APPLY (menulis DB)' : 'DRY-RUN');
  console.log('Unit:', UNIT_NAME, '| target unit_type:', UNIT_TYPE);
  console.log('KPI Excel:', EXCEL.length, '| total bobot:', EXCEL.reduce((s, k) => s + k.weight, 0));
  console.log('');

  const [existing] = await pool.query(
    'SELECT id, kpi_code, name, unit_type, weight, target, polarity FROM kpis WHERE unit_name = ? ORDER BY unit_type, id',
    [UNIT_NAME]
  );
  console.log('Baris lama:', existing.length);
  existing.forEach((r) => console.log('  -', r.id, '|', r.unit_type, '| w' + r.weight, '| t' + r.target, '|', r.name));
  console.log('');

  const byKey = new Map(EXCEL.map((k) => [k.key, k]));
  const wrongType = [];
  const orphan = [];
  const matched = [];

  for (const row of existing) {
    const ut = String(row.unit_type || '').toLowerCase();
    if (ut !== UNIT_TYPE) { wrongType.push(row); continue; }
    const k = byKey.get(normName(row.name));
    if (!k) { orphan.push(row); continue; }
    matched.push({ row, k });
  }

  console.log('[A] Hapus baris unit_type salah (duplikat di Divisi):', wrongType.length);
  wrongType.forEach((r) => console.log('     x', r.id, '(unit_type=' + r.unit_type + ')', r.name));
  console.log('[B] Hapus baris project di luar Excel (inkomplit/duplikat):', orphan.length);
  orphan.forEach((r) => console.log('     x', r.id, 'w' + r.weight, r.name));
  console.log('[C] Update dari Excel (id dipertahankan):', matched.length);
  matched.forEach(({ row }) => console.log('     ~', row.id, '->', row.name));

  const matchedKeys = new Set(matched.map((m) => m.k.key));
  const toInsert = EXCEL.filter((k) => !matchedKeys.has(k.key));

  console.log('[D] Insert KPI baru:', toInsert.length);
  toInsert.forEach((k) => console.log('     +', k.name, '(w' + k.weight + ')'));
  console.log('');

  const deletes = [...wrongType, ...orphan];

  if (!APPLY) {
    console.log('DRY-RUN selesai. Jalankan dengan --apply untuk menulis ke DB.');
    await pool.end();
    return;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    for (const row of deletes) {
      await conn.query('UPDATE kpis SET parent_kpi_id = NULL WHERE parent_kpi_id = ?', [row.id]).catch(() => {});
      await conn.query('DELETE FROM kpi_team_comments WHERE kpi_id = ?', [row.id]).catch(() => {});
      await conn.query('DELETE FROM kpis WHERE id = ?', [row.id]);
    }
    if (deletes.length) console.log('Terhapus:', deletes.length, 'baris.');

    let idx = 0;
    for (const { row, k } of matched) {
      await conn.query(
        `UPDATE kpis SET kpi_code=?, name=?, perspective=?, unit=?, polarity=?, target=?, weight=?,
                unit_name=?, unit_type=?, jabatan=?, monthly_data=?, monthly_target=?, sort_order=?
         WHERE id=?`,
        [UNIT_CODE, k.name, k.perspective, k.unit, k.polarity, k.target === null ? null : String(k.target),
         k.weight, UNIT_NAME, UNIT_TYPE, JABATAN, JSON.stringify(k.md), JSON.stringify(k.mt), idx++, row.id]
      );
    }
    if (matched.length) console.log('Ter-update:', matched.length, 'baris.');

    for (const k of toInsert) {
      const id = 'kpi_unit_pcc_' + Date.now() + '_' + idx;
      await conn.query(
        `INSERT INTO kpis (id, kpi_code, name, perspective, unit, polarity, target, actual, weight,
                            unit_name, jabatan, strategy_id, manual_indeks, monthly_data, monthly_target,
                            unit_type, parent_kpi_id, status, description, formula, objective,
                            created_by, is_locked, sort_order)
         VALUES (?,?,?,?,?,?,?,0,?,?,?,NULL,NULL,?,?,?,NULL,'Draft',NULL,NULL,NULL,?,0,?)`,
        [id, UNIT_CODE, k.name, k.perspective, k.unit, k.polarity,
         k.target === null ? null : String(k.target), k.weight, UNIT_NAME, JABATAN,
         JSON.stringify(k.md), JSON.stringify(k.mt), UNIT_TYPE, 'fix-pcc-unit-kpi', idx++]
      );
    }
    if (toInsert.length) console.log('Ter-insert:', toInsert.length, 'baris.');

    await conn.commit();
    console.log('COMMIT OK.');
  } catch (err) {
    await conn.rollback();
    console.error('ROLLBACK — gagal:', err.message);
    process.exitCode = 1;
  } finally {
    conn.release();
  }

  const [agg] = await pool.query(
    'SELECT unit_type, COUNT(*) n, SUM(weight) bobot FROM kpis WHERE unit_name = ? GROUP BY unit_type',
    [UNIT_NAME]
  );
  console.log('');
  console.log('VERIFIKASI group by unit_type:', JSON.stringify(agg));
  const [rows] = await pool.query(
    'SELECT kpi_code, name, perspective, unit, weight, target, polarity FROM kpis WHERE unit_name = ? ORDER BY sort_order',
    [UNIT_NAME]
  );
  console.log('Total KPI:', rows.length);
  rows.forEach((r) => console.log('  OK', r.kpi_code, '|', r.perspective, '| w' + r.weight, '| t' + r.target, '|', r.polarity, '|', r.unit, '|', r.name));

  await pool.end();
})().catch(async (e) => {
  console.error('FATAL:', e.message);
  try { await pool.end(); } catch (_) {}
  process.exit(1);
});
