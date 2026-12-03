#!/usr/bin/env node
const db = require('./db');
const scoring = require('./lib/kpi-scoring');

const FIX = {
  target: 12,
  md: { Jan: 33, Feb: 24, Mar: 7, Apr: 2, Mei: 6, Jun: 6, Jul: 1, Ags: 1, Sep: 1, Okt: 18 },
  mt: { Jan: 14, Feb: 13, Mar: 13, Apr: 13, Mei: 13, Jun: 13, Jul: 12, Ags: 13, Sep: 12, Okt: 11 },
};

(async () => {
  const [rows] = await db.query(
    'SELECT id, unit_name, target, monthly_data, monthly_target, weight, polarity, unit, perspective, name FROM kpis WHERE unit_name LIKE ? AND name LIKE ? LIMIT 1',
    ['%Merek%', '%NPL%']
  );
  if (!rows.length) {
    console.log('MISSING_MEREK');
    process.exit(1);
  }
  const row = rows[0];
  await db.query('UPDATE kpis SET monthly_data=?, monthly_target=?, target=? WHERE id=?', [
    JSON.stringify(FIX.md),
    JSON.stringify(FIX.mt),
    FIX.target,
    row.id,
  ]);
  const kpi = {
    name: row.name,
    unit: row.unit || 'percentage',
    polarity: row.polarity || 'minimize_c',
    weight: row.weight || 10,
    target: FIX.target,
    perspective: row.perspective,
    monthly_data: FIX.md,
    monthly_target: FIX.mt,
  };
  console.log(JSON.stringify({ id: row.id, unit: row.unit_name, indeks: scoring.summarizeKpiSet([kpi]).skor }, null, 2));
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
