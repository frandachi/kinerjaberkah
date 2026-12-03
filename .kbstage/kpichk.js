require('dotenv').config({ path: __dirname + '/.env', quiet: true });
const db = require('./db');
(async () => {
  const [rows] = await db.query(
    `SELECT id, name, unit, polarity, perspective, weight, target, manual_indeks, monthly_target, monthly_data
     FROM kpis
     WHERE COALESCE(unit_type,'') <> 'master'
       AND (name LIKE '%Potensi Kerugian yang Teridentifikasi%' OR name LIKE '%Recovery Kerugian%' OR name LIKE '%Implementable Recommendation%' OR name LIKE '%High Risk Finding%' OR name LIKE '%Employee Integrity%')
     ORDER BY name, unit_name
     LIMIT 40`
  );
  for (const r of rows) {
    console.log(JSON.stringify({
      name: r.name,
      unit: r.unit,
      polarity: r.polarity,
      perspective: r.perspective,
      weight: r.weight,
      target: r.target,
      manual: r.manual_indeks,
      mt: r.monthly_target,
      md: r.monthly_data,
    }));
  }
  console.log('COUNT', rows.length);
})().catch((e) => console.error('ERR', e.message))
  .finally(() => db.end().then(() => process.stdout.write('', () => process.exit(0))));
