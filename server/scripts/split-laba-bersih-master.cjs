#!/usr/bin/env node
/**
 * Pisahkan konsep Laba Bersih menjadi 2 master:
 *   1) KPI-FIN-01 "Laba Bersih (Konsolidasi)"  → Divisi / unit pusat
 *   2) "Laba Bersih" (kode baru, master sendiri) → Cabang / Capem (kc/kcp/kk/kck & pegawai cabang/capem)
 *
 * Usage (di folder server):
 *   node scripts/split-laba-bersih-master.cjs            # dry-run
 *   node scripts/split-laba-bersih-master.cjs --apply    # tulis permanen
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const db = require('../db');
const {
  RESERVED_CODES,
  groupKeyForName,
  normalizeNameForContext,
  isLabaBersihFamily,
  ensureMasterCodeForKpi,
  aggregateMasterFromChildren,
} = require('../lib/kpi-master');

const APPLY = process.argv.includes('--apply');
const FIN01 = { code: 'KPI-FIN-01', ...RESERVED_CODES['KPI-FIN-01'] };
const CABANG_CTX = {
  unitName: 'Cabang Utama Medan',
  unitType: 'kc',
  jabatan: 'Pemimpin Cabang',
};

function classify(rows) {
  const out = { cabang: [], pusat: [] };
  for (const r of rows) {
    const effectiveName = normalizeNameForContext(r.name, {
      unitName: r.unit_name,
      unitType: r.unit_type,
      jabatan: r.jabatan,
    });
    if (effectiveName === 'Laba Bersih') out.cabang.push(r);
    else out.pusat.push(r);
  }
  return out;
}

async function main() {
  console.log('=== Split Master Laba Bersih (Konsolidasi vs Cabang/Capem) ===');
  console.log('Mode:', APPLY ? 'APPLY (tulis permanen)' : 'DRY-RUN (tidak menulis)');

  const [[fin01Meta]] = await db.query(
    'SELECT code, name, perspective, unit, polarity, match_keys, match_names FROM master_kpis WHERE code = ?',
    [FIN01.code]
  );
  if (!fin01Meta) throw new Error('Master KPI-FIN-01 tidak ditemukan');
  console.log('Master FIN-01 sekarang:', JSON.stringify(fin01Meta));

  const [allMasters] = await db.query('SELECT code, name FROM master_kpis WHERE code LIKE ? ORDER BY code', ['KPI-FIN-%']);
  const cabangMasterBefore = allMasters.find((m) => groupKeyForName(m.name) === 'laba bersih');
  console.log('Master Laba Bersih (cabang) sebelum:', cabangMasterBefore ? `${cabangMasterBefore.code} ${cabangMasterBefore.name}` : '(belum ada)');

  const [rows] = await db.query(
    `SELECT id, name, kpi_code, parent_kpi_id, unit_name, unit_type, jabatan
     FROM kpis
     WHERE COALESCE(unit_type, '') <> 'master'`
  );
  const labaRows = rows.filter((r) => isLabaBersihFamily(r.name));
  const { cabang, pusat } = classify(labaRows);
  console.log('Baris Laba Bersih ditemukan :', labaRows.length);
  console.log('  → Cabang / Capem          :', cabang.length);
  console.log('  → Divisi / unit pusat     :', pusat.length);
  console.log('Contoh pusat:', pusat.map((r) => `${r.unit_type}:${r.unit_name}`).join(' | '));

  if (!APPLY) {
    const [preview] = await db.query(
      `SELECT unit_type, COUNT(*) n FROM kpis
       WHERE COALESCE(unit_type,'')<>'master' AND name LIKE 'laba bersih%' AND name NOT LIKE '%pertumbuhan%'
       GROUP BY unit_type`
    );
    console.log('Nama saat ini per unit_type:', preview);
    console.log('\nDry-run selesai. Jalankan dengan --apply untuk menerapkan.');
    return;
  }

  // 1) Rapikan metadata KPI-FIN-01 dulu agar alias lama 'laba bersih' tidak
  //    menangkap lookup master cabang.
  await db.query(
    'UPDATE master_kpis SET name = ?, match_names = ?, match_keys = ?, description = ? WHERE code = ?',
    [
      FIN01.name,
      JSON.stringify([FIN01.name]),
      JSON.stringify([FIN01.groupKey]),
      `Master KPI ${FIN01.name} (${FIN01.code}) — konsolidasi Divisi / unit pusat`,
      FIN01.code,
    ]
  );
  await db.query(
    "UPDATE kpis SET name = ? WHERE id = ? AND COALESCE(unit_type,'') = 'master'",
    [FIN01.name, FIN01.code]
  );

  // 2) Pastikan master "Laba Bersih" (cabang/capem) ada
  const cabangCode = await ensureMasterCodeForKpi(db, {
    name: 'Laba Bersih',
    perspective: 'financial',
    unit: fin01Meta.unit || 'currency',
    polarity: fin01Meta.polarity || 'maximize_a',
    ...CABANG_CTX,
  });
  if (!cabangCode) throw new Error('Gagal memastikan kode master Laba Bersih cabang');
  console.log('Master Laba Bersih (cabang) code:', cabangCode);
  if (cabangCode === FIN01.code) throw new Error('Kode master cabang tidak boleh sama dengan KPI-FIN-01');

  await db.query(
    'UPDATE master_kpis SET name = ?, match_names = ?, match_keys = ?, description = ? WHERE code = ?',
    [
      'Laba Bersih',
      JSON.stringify(['Laba Bersih']),
      JSON.stringify(['laba bersih']),
      `Master KPI Laba Bersih (${cabangCode}) — Cabang / Capem`,
      cabangCode,
    ]
  );
  await db.query(
    "UPDATE kpis SET name = ? WHERE id = ? AND COALESCE(unit_type,'') = 'master'",
    ['Laba Bersih', cabangCode]
  );

  // 3) Rename + relink baris scorecard sesuai konteks
  let updatedCabang = 0;
  let updatedPusat = 0;
  for (const r of cabang) {
    const res = await db.query(
      'UPDATE kpis SET name = ?, kpi_code = ?, parent_kpi_id = ? WHERE id = ?',
      ['Laba Bersih', cabangCode, cabangCode, r.id]
    );
    if ((res[0]?.affectedRows || 0) > 0) updatedCabang += 1;
  }
  for (const r of pusat) {
    const res = await db.query(
      'UPDATE kpis SET name = ?, kpi_code = ?, parent_kpi_id = ? WHERE id = ?',
      [FIN01.name, FIN01.code, FIN01.code, r.id]
    );
    if ((res[0]?.affectedRows || 0) > 0) updatedPusat += 1;
  }
  console.log(`Baris diubah: cabang/capem=${updatedCabang}, pusat/divisi=${updatedPusat}`);

  // 4) Agregasi ulang kedua master
  const aggFin = await aggregateMasterFromChildren(db, FIN01.code);
  const aggCab = await aggregateMasterFromChildren(db, cabangCode);
  console.log(`Agregasi ${FIN01.code}: childCount=${aggFin.childCount}`);
  console.log(`Agregasi ${cabangCode}: childCount=${aggCab.childCount}`);

  // 5) Verifikasi
  const [unlinked] = await db.query(
    `SELECT COUNT(*) n FROM kpis WHERE COALESCE(unit_type,'')<>'master' AND (kpi_code IS NULL OR kpi_code='' OR parent_kpi_id IS NULL OR parent_kpi_id='')`
  );
  const [masters] = await db.query('SELECT COUNT(*) n FROM master_kpis');
  const [labaGroups] = await db.query(
    `SELECT m.code, m.name, COUNT(c.id) childCount
     FROM master_kpis m
     LEFT JOIN kpis c ON (c.parent_kpi_id = m.code OR c.kpi_code = m.code)
       AND c.id <> m.code AND COALESCE(c.unit_type,'') <> 'master'
     WHERE m.name LIKE 'laba bersih%'
     GROUP BY m.code, m.name ORDER BY m.code`
  );
  console.log('Verifikasi: masters=', masters[0].n, 'unlinked=', unlinked[0].n);
  console.log('Laba Bersih masters:', labaGroups);
  if (unlinked[0].n !== 0) throw new Error('Masih ada baris tanpa master');
  if (aggFin.childCount !== pusat.length || aggCab.childCount !== cabang.length) {
    throw new Error('Jumlah child tidak sesuai hasil klasifikasi');
  }
  console.log('\nSELESAI.');
}

main()
  .catch((err) => {
    console.error('Gagal:', err.message);
    process.exitCode = 1;
  })
  .finally(() => {
    setTimeout(() => process.exit(process.exitCode || 0), 300);
  });
