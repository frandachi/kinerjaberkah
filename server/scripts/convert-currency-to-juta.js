/**
 * Ubah KPI individu bersatuan currency yang masih dalam Rupiah penuh menjadi Juta Rupiah
 * (satuan Master KPI). Baris dianggap Rupiah penuh bila ada nilai realisasi/target/actual
 * dengan |nilai| ≥ 1.000.000; baris yang sudah dalam juta dibiarkan.
 *
 *   node scripts/convert-currency-to-juta.js --dry-run
 *   node scripts/convert-currency-to-juta.js
 */
require('dotenv').config({ path: __dirname + '/../.env', quiet: true });
const db = require('../db');
const { aggregateMasterFromChildren } = require('../lib/kpi-master');
const { rupiahToJutaKpi, looksLikeFullRupiah } = require('../lib/kpi-individu-import');

const DRY = process.argv.includes('--dry-run');

function parseJson(v) {
  if (!v) return {};
  if (typeof v === 'object') return v;
  try { return JSON.parse(v) || {}; } catch { return {}; }
}

(async () => {
  const [rows] = await db.query(
    "SELECT id, kpi_code, name, unit_name, target, actual, monthly_data, monthly_target FROM kpis WHERE unit_type = 'pegawai' AND unit = 'currency'"
  );
  const perCode = {};
  const updates = [];
  for (const r of rows) {
    const kpi = {
      monthly_data: parseJson(r.monthly_data),
      monthly_target: parseJson(r.monthly_target),
      actual: r.actual,
      target: r.target,
    };
    const stat = (perCode[r.kpi_code || r.name] ||= { total: 0, convert: 0 });
    stat.total += 1;
    if (!looksLikeFullRupiah(kpi)) continue;
    stat.convert += 1;
    updates.push({ id: r.id, code: r.kpi_code, ...rupiahToJutaKpi(kpi) });
  }

  console.log(`Mode: ${DRY ? 'DRY-RUN' : 'WRITE'} | KPI currency: ${rows.length} | diubah ke juta: ${updates.length}`);
  Object.entries(perCode).forEach(([code, s]) => console.log(`  ${code}: ${s.convert}/${s.total}`));
  if (DRY || !updates.length) process.exit(0);

  const ts = new Date(Date.now() + 7 * 3600 * 1000).toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const backup = `kpis_backup_juta_${ts.slice(0, 8)}_${ts.slice(8)}`;
  await db.query(`CREATE TABLE \`${backup}\` AS SELECT * FROM kpis WHERE unit_type = 'pegawai' AND unit = 'currency'`);
  console.log('Backup:', backup);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    for (const u of updates) {
      await conn.query('UPDATE kpis SET monthly_data = ?, monthly_target = ?, actual = ?, target = ? WHERE id = ?', [
        JSON.stringify(u.monthly_data), JSON.stringify(u.monthly_target), u.actual, u.target, u.id,
      ]);
    }
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
  console.log('Diupdate:', updates.length);

  const codes = [...new Set(updates.map((u) => u.code).filter(Boolean))];
  for (const code of codes) await aggregateMasterFromChildren(db, code);
  console.log('Master KPI diagregasi ulang:', codes.length);
  console.log(`Rollback: UPDATE kpis k JOIN \`${backup}\` b ON b.id = k.id SET k.monthly_data = b.monthly_data, k.monthly_target = b.monthly_target, k.actual = b.actual, k.target = b.target;`);
  process.exit(0);
})().catch((e) => {
  console.error('ERR', e.message);
  process.exit(1);
});
