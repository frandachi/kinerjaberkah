/**
 * Perbaiki polarisasi KPI Pj. Pemimpin Divisi SME & Commercial
 * sesuai template SMEC-1 / matriks polarisasi.
 */
const db = require('../server/db');

const RULES = [
  { match: /pendapatan bunga kelolaan/i, polarity: 'maximize_a', unit: 'currency' },
  { match: /fee based kelolaan/i, polarity: 'maximize_a', unit: 'currency' },
  { match: /cost of credit/i, polarity: 'minimize_a', unit: 'currency' },
  { match: /indeks kepuasan pelanggan/i, polarity: 'maximize_c', unit: 'score' },
  { match: /jumlah noa kredit/i, polarity: 'maximize_a', unit: 'number' },
  { match: /pertumbuhan o\/?s kredit/i, polarity: 'maximize_a', unit: 'percentage' },
  { match: /\btat total kredit/i, polarity: 'minimize_a', unit: 'percentage' },
  { match: /penyaluran kredit ke sektor prioritas/i, polarity: 'maximize_a', unit: 'percentage' },
  { match: /rasio npl|npf gross/i, polarity: 'minimize_c', unit: 'percentage' },
  { match: /kol\.?\s*1|kol 1/i, polarity: 'maximize_a', unit: 'percentage' },
  { match: /sla pembaharuan kredit/i, polarity: 'maximize_b', unit: 'percentage' },
  { match: /program kerja rbb/i, polarity: 'maximize_b', unit: 'percentage' },
  { match: /tindak lanjut temuan/i, polarity: 'maximize_b', unit: 'percentage' },
  { match: /culture implementation/i, polarity: 'maximize_c', unit: 'score' },
  { match: /employee integrity/i, polarity: 'maximize_c', unit: 'score' },
];

(async () => {
  const [rows] = await db.query(
    `SELECT id, name, unit, polarity, kpi_code, jabatan, unit_name
     FROM kpis
     WHERE COALESCE(unit_type,'') <> 'master'
       AND unit_name LIKE '%SME%'
       AND jabatan LIKE '%Pemimpin Divisi SME%'`
  );
  console.log('Found', rows.length, 'KPI rows');
  let n = 0;
  const touched = new Set();
  for (const r of rows) {
    const rule = RULES.find((x) => x.match.test(r.name));
    if (!rule) {
      console.log('NO RULE', r.name);
      continue;
    }
    if (r.polarity === rule.polarity && r.unit === rule.unit) {
      console.log('OK', rule.polarity, r.name.slice(0, 50));
      continue;
    }
    await db.query('UPDATE kpis SET polarity = ?, unit = ? WHERE id = ?', [rule.polarity, rule.unit, r.id]);
    if (r.kpi_code) {
      touched.add(r.kpi_code);
      await db.query('UPDATE master_kpis SET polarity = ?, unit = ? WHERE code = ?', [rule.polarity, rule.unit, r.kpi_code]).catch(() => null);
      await db.query(
        "UPDATE kpis SET polarity = ?, unit = ? WHERE id = ? AND COALESCE(unit_type,'') = 'master'",
        [rule.polarity, rule.unit, r.kpi_code]
      ).catch(() => null);
    }
    n += 1;
    console.log('FIXED', `${r.polarity}/${r.unit} -> ${rule.polarity}/${rule.unit}`, r.name.slice(0, 50));
  }
  console.log('Updated', n, 'rows; masters', [...touched].join(', '));
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
