/**
 * Konversi semua KPI currency (unit + pegawai) yang masih Rupiah penuh → Juta Rupiah.
 *
 *   node scripts/convert-currency-to-juta-all.js --dry-run
 *   node scripts/convert-currency-to-juta-all.js
 */
require('dotenv').config({ path: __dirname + '/../.env', quiet: true });
const db = require('../db');
const { rupiahToJutaKpi, looksLikeFullRupiah } = require('../lib/kpi-individu-import');

const DRY = process.argv.includes('--dry-run');

function parseJson(v) {
  if (!v) return {};
  if (typeof v === 'object') return v;
  try { return JSON.parse(v) || {}; } catch { return {}; }
}

(async () => {
  const [rows] = await db.query(
    "SELECT id, name, unit_name, unit_type, target, actual, monthly_data, monthly_target FROM kpis WHERE unit = 'currency' AND COALESCE(unit_type,'') <> 'master'"
  );
  const updates = [];
  for (const r of rows) {
    const kpi = {
      monthly_data: parseJson(r.monthly_data),
      monthly_target: parseJson(r.monthly_target),
      actual: r.actual,
      target: r.target,
    };
    if (!looksLikeFullRupiah(kpi)) continue;
    updates.push({
      id: r.id,
      name: r.name,
      unit_name: r.unit_name,
      unit_type: r.unit_type,
      ...rupiahToJutaKpi(kpi),
    });
  }

  console.log(`Mode: ${DRY ? 'DRY-RUN' : 'WRITE'} | currency: ${rows.length} | convert: ${updates.length}`);
  updates.slice(0, 12).forEach((u) => {
    console.log(`  ${u.unit_type || '-'} | ${u.unit_name} | ${u.name} → target ${u.target}`);
  });
  if (DRY || !updates.length) process.exit(0);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    for (const u of updates) {
      await conn.query(
        'UPDATE kpis SET monthly_data = ?, monthly_target = ?, actual = ?, target = ? WHERE id = ?',
        [JSON.stringify(u.monthly_data), JSON.stringify(u.monthly_target), u.actual, u.target, u.id]
      );
    }
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
  console.log('updated', updates.length);
  process.exit(0);
})().catch((e) => {
  console.error('ERR', e.message);
  process.exit(1);
});
