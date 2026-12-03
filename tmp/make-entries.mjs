import XLSX from "../server/node_modules/xlsx/xlsx.js";
import fs from "fs";
import { parseKpiIndividuWorkbook } from "../assets/kpi-individu-parser-Npp01.js";
const all = [];
for (const f of process.argv.slice(2)) {
  const { entries } = parseKpiIndividuWorkbook(XLSX.readFile(f), XLSX.utils);
  all.push(...entries);
}
all.forEach((e, i) => { e.key = i; });
fs.writeFileSync("/tmp/kb-entries.json", JSON.stringify({ dryRun: true, entries: all }));
console.log("entries", all.length, "bytes", fs.statSync("/tmp/kb-entries.json").size);
