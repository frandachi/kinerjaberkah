#!/usr/bin/env node
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const db = require('../db');

(async () => {
  const [rows] = await db.query(`
    SELECT jabatan, COUNT(*) c
    FROM pegawai
    WHERE LOWER(jabatan) LIKE '%pemimpin%'
      AND LOWER(jabatan) NOT LIKE '%wakil%'
    GROUP BY jabatan
    ORDER BY c DESC
    LIMIT 60
  `);
  console.log('=== jabatan pemimpin ===');
  rows.forEach((r) => console.log(String(r.c).padStart(4), r.jabatan));

  const [u] = await db.query(
    "SELECT COUNT(*) c FROM kpis WHERE pic = 'from-individu-pemimpin'"
  );
  console.log('\nsynced copies', u[0].c);

  const [t] = await db.query(
    "SELECT COALESCE(unit_type,'(null)') ut, COUNT(*) c FROM kpis WHERE pic = 'from-individu-pemimpin' GROUP BY unit_type"
  );
  console.log('by unit_type', t);

  const [units] = await db.query(`
    SELECT unit_name, jabatan, COUNT(*) c
    FROM pegawai
    WHERE (
      LOWER(jabatan) LIKE 'pemimpin divisi%'
      OR LOWER(jabatan) LIKE 'pemimpin departemen%'
      OR LOWER(jabatan) LIKE 'pemimpin ukk%'
      OR LOWER(jabatan) LIKE 'pemimpin unit%'
      OR LOWER(jabatan) LIKE 'pemimpin cabang%'
      OR LOWER(jabatan) LIKE 'pemimpin capem%'
      OR LOWER(jabatan) LIKE 'pemimpin project%'
      OR LOWER(jabatan) LIKE 'pemimpin proyek%'
      OR LOWER(jabatan) LIKE 'pj. pemimpin%'
      OR LOWER(jabatan) LIKE 'pj pemimpin%'
    )
      AND LOWER(jabatan) NOT LIKE '%wakil%'
    GROUP BY unit_name, jabatan
    ORDER BY unit_name, jabatan
    LIMIT 80
  `);
  console.log('\n=== sample heads ===');
  units.forEach((r) => console.log(`- ${r.unit_name} | ${r.jabatan} (${r.c})`));

  await db.end();
})().catch(async (e) => {
  console.error(e.message);
  try { await db.end(); } catch (_) {}
  process.exit(1);
});
