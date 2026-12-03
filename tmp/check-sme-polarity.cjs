const db = require('../server/db');

const EXPECTED = [
  ['Pendapatan Bunga Kelolaan Div. SME & Commercial', 'maximize_a', 'currency'],
  ['Fee Based Kelolaan Div. SME & Commercial', 'maximize_a', 'currency'],
  ['Cost of Credit', 'minimize_a', 'currency'],
  ['Indeks Kepuasan Pelanggan', 'maximize_c', 'score'],
  ['Jumlah NoA Kredit Kelolaan Div. SME & Commercial', 'maximize_a', 'number'],
  ['Pertumbuhan O/S Kredit Kelolaan Div. SME & Commercial', 'maximize_a', 'percentage'],
  ['TAT Total Kredit (Entry s.d Putusan)', 'minimize_a', 'percentage'],
  ['Penyaluran Kredit Ke Sektor Prioritas Daerah (Government Sector)', 'maximize_a', 'percentage'],
  ['Rasio NPL/NPF Gross Kelolaan Div. SME & Commercial', 'minimize_c', 'percentage'],
  ['O/S Kredit Kol. 1 yang direalisasikan selama <1 Tahun yang Direview', 'maximize_a', 'percentage'],
  ['SLA Pembaharuan Kredit', 'maximize_b', 'percentage'],
  ['Realisasi Program Kerja RBB Divisi sesuai Timeline', 'maximize_b', 'percentage'],
  ['Penyelesaian Tindak Lanjut Temuan sesuai Komitmen', 'maximize_b', 'percentage'],
  ['Culture Implementation Index', 'maximize_c', 'score'],
  ['Employee Integrity Index', 'maximize_c', 'score'],
];

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[<>]/g, '')
    .trim();
}

(async () => {
  const [pegawai] = await db.query(
    `SELECT id, name, npp, jabatan, unit_name FROM pegawai
     WHERE name LIKE ? OR jabatan LIKE ? OR unit_name LIKE ?
     LIMIT 30`,
    ['%Indra Syah%', '%SME%', '%SME%']
  );
  console.log('=== PEGAWAI ===');
  console.log(JSON.stringify(pegawai, null, 2));

  const [rows] = await db.query(
    `SELECT id, name, unit, polarity, weight, target, unit_name, jabatan, unit_type,
            id AS kpi_id
     FROM kpis
     WHERE COALESCE(unit_type,'') <> 'master'
       AND (
         jabatan LIKE '%SME%' OR unit_name LIKE '%SME%'
         OR name LIKE '%SME & Commercial%'
         OR name LIKE '%Pendapatan Bunga Kelolaan%'
         OR name LIKE '%Culture Implementation%'
         OR name LIKE '%Cost of Credit%'
       )
     ORDER BY jabatan, sort_order, name`
  );
  console.log('\n=== KPI ROWS', rows.length, '===');
  for (const r of rows) {
    console.log(
      [
        r.polarity || '-',
        r.unit || '-',
        String(r.weight),
        (r.jabatan || '').slice(0, 36),
        (r.name || '').slice(0, 58),
      ].join(' | ')
    );
  }

  console.log('\n=== COMPARE EXPECTED vs DB (by name contains) ===');
  for (const [ename, epol, eunit] of EXPECTED) {
    const hits = rows.filter((r) => norm(r.name).includes(norm(ename).slice(0, 28)));
    if (!hits.length) {
      console.log('MISSING', epol, eunit, ename.slice(0, 50));
      continue;
    }
    for (const h of hits) {
      const okPol = String(h.polarity || '').toLowerCase() === epol;
      const okUnit = String(h.unit || '').toLowerCase() === eunit;
      console.log(
        (okPol && okUnit ? 'OK   ' : 'DIFF ') +
          `exp=${epol}/${eunit} got=${h.polarity}/${h.unit} :: ${h.name.slice(0, 50)}`
      );
    }
  }
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
