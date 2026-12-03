const mysql = require('mysql2/promise');

(async () => {
  const db = await mysql.createConnection({
    host: '127.0.0.1',
    user: 'pasiongo_kinerjaberkah',
    password: 'V.6cx@6yRf_=S)*',
    database: 'pasiongo_kinerjaberkah'
  });

  console.log('=== RESTORING RINALDI DANI SCORECARDS & MUTATION DATA ===\n');

  // 1. Re-insert / Restore KPI 1 (Scorecard 1 - Periode Lama: Jan-Agt 2026)
  const kpi1Id = 'kpi_1789404698120803';
  const kpi1MonthlyTarget = {
    '2026-01': '1000', '2026-02': '1000', '2026-03': '1000', '2026-04': '1000',
    '2026-05': '1000', '2026-06': '1000', '2026-07': '1000', '2026-08': '1000'
  };
  const kpi1MonthlyData = {};

  await db.query(`
    INSERT INTO kpis (
      id, name, unit, polarity, weight, target, actual, status, perspective,
      jabatan, unit_type, unit_name, monthly_target, monthly_data, manual_indeks, is_locked
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      name = VALUES(name),
      weight = VALUES(weight),
      target = VALUES(target),
      actual = VALUES(actual),
      monthly_target = VALUES(monthly_target),
      monthly_data = VALUES(monthly_data),
      is_locked = VALUES(is_locked)
  `, [
    kpi1Id,
    'Pengembangan Mobile Kredit',
    'Fitur',
    'maximize',
    20.00,
    '1000',
    0.00,
    'Draft',
    'financial',
    'Endpoint & Network Specialist',
    'pegawai',
    'Divisi Teknologi Informasi',
    JSON.stringify(kpi1MonthlyTarget),
    JSON.stringify(kpi1MonthlyData),
    null,
    1 // Locked because historical period
  ]);
  console.log('✓ Restored KPI 1: Pengembangan Mobile Kredit (Scorecard Lama)');

  // 2. Re-insert / Restore KPI 2 (Scorecard 2 - Periode Baru: Sep-Des 2026)
  const kpi2Id = 'kpi_1789404746077602';
  const kpi2MonthlyTarget = {
    '2026-09': '80000', '2026-10': '80000', '2026-11': '80000', '2026-12': '80000'
  };
  const kpi2MonthlyData = {
    '2026-09': { realisasi: '90000' }
  };

  await db.query(`
    INSERT INTO kpis (
      id, name, unit, polarity, weight, target, actual, status, perspective,
      jabatan, unit_type, unit_name, monthly_target, monthly_data, manual_indeks, is_locked
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      name = VALUES(name),
      weight = VALUES(weight),
      target = VALUES(target),
      actual = VALUES(actual),
      monthly_target = VALUES(monthly_target),
      monthly_data = VALUES(monthly_data),
      is_locked = VALUES(is_locked)
  `, [
    kpi2Id,
    'Laba Bersih (Konsolidasi)',
    'Juta',
    'maximize',
    10.00,
    '80000',
    90000.00,
    'Draft',
    'financial',
    'Pemimpin Departemen Digital Banking Consumer',
    'pegawai',
    'Divisi Digital Banking',
    JSON.stringify(kpi2MonthlyTarget),
    JSON.stringify(kpi2MonthlyData),
    null,
    0
  ]);
  console.log('✓ Restored KPI 2: Laba Bersih (Konsolidasi) (Scorecard Baru)');

  // 3. Clean up mutation_history for Rinaldi Dani
  // Hapus duplikat id 5 (test mutation lama yang unit/jabatannya sama)
  await db.query(`DELETE FROM mutation_history WHERE id = 5 AND pegawai_id = 'peg_all_2549'`);

  // Update id 3 (mutasi utama) dengan periode dan KPI terpisah
  await db.query(`
    UPDATE mutation_history
    SET old_unit_name = 'Divisi Teknologi Informasi',
        old_jabatan = 'Endpoint & Network Specialist',
        new_unit_name = 'Divisi Digital Banking',
        new_jabatan = 'Pemimpin Departemen Digital Banking Consumer',
        effective_date = '2026-09-01',
        old_period_start = '2026-01-01',
        old_period_end = '2026-08-31',
        new_period_start = '2026-09-01',
        new_period_end = '2026-12-31',
        old_kpi_ids = ?,
        new_kpi_ids = ?,
        status = 'active',
        notes = 'Scorecard 1 (Jan-Agt): Pengembangan Mobile Kredit (Divisi TI); Scorecard 2 (Sep-Des): Laba Bersih (Divisi Digital Banking)'
    WHERE id = 3 AND pegawai_id = 'peg_all_2549'
  `, [
    JSON.stringify([kpi1Id]),
    JSON.stringify([kpi2Id])
  ]);
  console.log('✓ Updated mutation record #3 with cleanly isolated periods & KPIs');

  // Verify
  const [mut] = await db.query(`SELECT * FROM mutation_history WHERE pegawai_id = 'peg_all_2549' AND status = 'active'`);
  console.log('\nVerified Mutation Record:');
  console.log(JSON.stringify(mut, null, 2));

  await db.end();
  console.log('\n✅ All data restored and properly configured!');
})().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
