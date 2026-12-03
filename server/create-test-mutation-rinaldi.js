#!/usr/bin/env node
/**
 * Script untuk create data mutasi test untuk Rinaldi Dani
 * Agar dual scorecard tabs bisa muncul di UI
 */

const mysql = require('mysql2/promise');

(async () => {
  // Check if running in production based on hostname or explicit env
  const hostname = require('os').hostname();
  const isProduction = hostname.includes('pasi') || 
                      process.argv.includes('--production') ||
                      process.env.FORCE_PROD === 'true';
  
  const dbConfig = isProduction ? {
    host: '127.0.0.1',
    user: 'pasiongo_kinerjaberkah',
    password: 'V.6cx@6yRf_=S)*',
    database: 'pasiongo_kinerjaberkah'
  } : {
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'kpi_corporate'
  };

  console.log(`🔧 Environment: ${isProduction ? 'PRODUCTION' : 'LOCAL'}`);
  console.log(`📊 Database: ${dbConfig.database}`);
  
  const db = await mysql.createConnection(dbConfig);

  try {
    // 1. Get Rinaldi Dani
    const [pegawai] = await db.query(
      "SELECT id, npp, name, unit_name, jabatan FROM pegawai WHERE name = 'Rinaldi Dani'"
    );
    
    if (!pegawai[0]) {
      console.error('❌ Rinaldi Dani tidak ditemukan!');
      process.exit(1);
    }
    
    const rinaldi = pegawai[0];
    console.log('✅ Found:', rinaldi.name);
    console.log('   NPP:', rinaldi.npp);
    console.log('   Unit:', rinaldi.unit_name);
    console.log('   Jabatan:', rinaldi.jabatan);

    // 2. Get KPI for old period (Jan-Aug)
    const [oldKpis] = await db.query(`
      SELECT id, name FROM kpis 
      WHERE jabatan = ? AND unit_name = ? 
      LIMIT 3
    `, [rinaldi.jabatan, rinaldi.unit_name]);

    if (oldKpis.length === 0) {
      console.error('❌ Tidak ada KPI untuk jabatan/unit ini!');
      process.exit(1);
    }

    const oldKpiIds = oldKpis.map(k => k.id);
    console.log(`\n✅ Found ${oldKpis.length} KPI lama:`);
    oldKpis.forEach(k => console.log(`   - ${k.name}`));

    // 3. Create different KPIs for new period (or use same for test)
    const newKpiIds = oldKpiIds; // For test, bisa sama dulu
    
    // 4. Insert mutation
    const effectiveDate = '2026-09-01'; // September 1, 2026
    const oldPeriodStart = '2026-01-01';
    const oldPeriodEnd = '2026-08-31';
    const newPeriodStart = '2026-09-01';
    const newPeriodEnd = '2026-12-31';

    const [result] = await db.query(`
      INSERT INTO mutation_history (
        pegawai_id,
        npp,
        employee_name,
        effective_date,
        old_unit_name,
        old_jabatan,
        new_unit_name,
        new_jabatan,
        old_kpi_ids,
        new_kpi_ids,
        old_period_start,
        old_period_end,
        new_period_start,
        new_period_end,
        status,
        notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      rinaldi.id,
      rinaldi.npp,
      rinaldi.name,
      effectiveDate,
      'Divisi Digital Banking', // old
      'Pemimpin Departemen Digital Banking Consumer', // old
      rinaldi.unit_name, // new (current)
      rinaldi.jabatan, // new (current)
      JSON.stringify(oldKpiIds),
      JSON.stringify(newKpiIds),
      oldPeriodStart,
      oldPeriodEnd,
      newPeriodStart,
      newPeriodEnd,
      'active',
      'Test mutation data untuk demo dual scorecard'
    ]);

    console.log('\n✅ Mutasi berhasil dibuat!');
    console.log('   ID:', result.insertId);
    console.log('   Effective Date:', effectiveDate);
    console.log('   Old Period: Jan - Ags');
    console.log('   New Period: Sep - Des');
    console.log('   Status: active');

    console.log('\n🎉 Sekarang refresh halaman KPI Individu untuk Rinaldi Dani');
    console.log('   Tabs "Periode Lama" dan "Periode Baru" akan muncul!');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  } finally {
    await db.end();
  }
})();
