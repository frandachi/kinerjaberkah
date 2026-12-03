#!/usr/bin/env node
/**
 * Reset KPI Individu pemimpin = salinan KPI Unit Kerja.
 * Usage: node scripts/sync-individu-from-unit.cjs
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mysql = require('mysql2/promise');
const { syncKpiIndividuFromUnit } = require('../lib/sync-kpi-individu-from-unit');

async function main() {
  const pool = await mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS || process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectionLimit: 4,
  });
  console.log('SYNC individu ← unit START');
  const result = await syncKpiIndividuFromUnit(pool);
  console.log(
    JSON.stringify(
      {
        deleted: result.deleted,
        inserted: result.inserted,
        unitCount: result.unitCount,
        heads: result.heads,
        skipped: result.skipped.length,
        skipSample: result.skipped.slice(0, 10),
        sampleUnits: result.units.slice(0, 8),
      },
      null,
      2
    )
  );
  await pool.end();
  console.log('DONE');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
