import { createRequire } from 'module';
import { parseKpiIndividuWorkbook, buildKpiIndividuTemplate } from '../assets/kpi-individu-parser-Npp01.js';

const require = createRequire(import.meta.url);
const XLSX = require('../server/node_modules/xlsx');

const files = process.argv.slice(2);
for (const f of files) {
  const wb = XLSX.readFile(f);
  const { entries, skipped } = parseKpiIndividuWorkbook(wb, XLSX.utils);
  console.log(`\n### ${f}`);
  if (skipped.length) console.log('SKIPPED', skipped);
  for (const e of entries) {
    const w = e.kpis.reduce((s, k) => s + k.weight, 0);
    console.log(`- [${e.sheet} r${e.rows}] ${e.nama || '(tanpa nama)'} | ${e.npp || '-'} | ${e.jabatan || '-'} | KPI=${e.kpis.length} bobot=${Math.round(w * 100) / 100}`);
  }
  if (process.env.DETAIL && entries[0]) console.log(JSON.stringify(entries[0].kpis, null, 1));
}

if (process.env.TEMPLATE) {
  const wb = buildKpiIndividuTemplate(XLSX.utils);
  XLSX.writeFile(wb, 'tmp/Template_Upload_KPI_Individu.xlsx');
  const back = parseKpiIndividuWorkbook(XLSX.readFile('tmp/Template_Upload_KPI_Individu.xlsx'), XLSX.utils);
  console.log('\n### TEMPLATE roundtrip', back.skipped, back.entries.map((e) => [e.nama, e.npp, e.jabatan, e.kpis.length, e.kpis.reduce((s, k) => s + k.weight, 0)]));
  console.log(JSON.stringify(back.entries[0].kpis.slice(0, 2), null, 1));
}
