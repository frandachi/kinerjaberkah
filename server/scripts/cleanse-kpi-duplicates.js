/**
 * Hapus KPI Unit/Individu dobel.
 * - Unit: 1 nama KPI per unit_type + unit_name (abaikan beda Pj/spasi/unicode)
 * - Individu: 1 nama per unit_name + jabatan + nama ternormalisasi
 *
 *   node scripts/cleanse-kpi-duplicates.js --dry-run
 *   node scripts/cleanse-kpi-duplicates.js
 */
require('dotenv').config({ path: __dirname + '/../.env', quiet: true });
const db = require('../db');

const DRY = process.argv.includes('--dry-run');

function compactName(n) {
  return String(n || '')
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    .replace(/[^a-zA-Z0-9%]+/g, '')
    .toLowerCase();
}

function parseJson(v) {
  if (!v) return {};
  if (typeof v === 'object') return v;
  try {
    return JSON.parse(v) || {};
  } catch {
    return {};
  }
}

function fillScore(row) {
  const mt = parseJson(row.monthly_target);
  const md = parseJson(row.monthly_data);
  const mtN = Object.values(mt).filter((x) => x !== '' && x != null).length;
  const mdN = Object.values(md).filter((x) => x !== '' && x != null).length;
  let score = mtN * 10 + mdN;
  if (/^from-individu/i.test(String(row.pic || ''))) score -= 40;
  if (!/^(pj\.|pjs\.|plt\.)/i.test(String(row.jabatan || ''))) score += 5;
  if (Number(row.target) || Number(row.actual)) score += 2;
  return score;
}

function pickKeep(group) {
  return [...group]
    .map((r) => ({ r, score: fillScore(r) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        String(b.r.created_at || '').localeCompare(String(a.r.created_at || '')) ||
        String(b.r.id).localeCompare(String(a.r.id))
    );
}

(async () => {
  const [rows] = await db.query(
    `SELECT id, name, unit_name, jabatan, unit_type, pic, target, actual, status,
            monthly_data, monthly_target, created_at
     FROM kpis WHERE COALESCE(unit_type,'') <> 'master'`
  );

  const toDelete = [];
  const unitMap = new Map();
  const pegMap = new Map();

  for (const r of rows) {
    const ut = String(r.unit_type || '').toLowerCase();
    const cn = compactName(r.name);
    if (!cn) continue;
    if (ut && ut !== 'pegawai') {
      const key = `${ut}|${String(r.unit_name || '').trim().toLowerCase()}|${cn}`;
      if (!unitMap.has(key)) unitMap.set(key, []);
      unitMap.get(key).push(r);
    } else if (ut === 'pegawai') {
      const key = `${String(r.unit_name || '').trim()}|${String(r.jabatan || '').trim()}|${cn}`;
      if (!pegMap.has(key)) pegMap.set(key, []);
      pegMap.get(key).push(r);
    }
  }

  let unitGroups = 0;
  let pegGroups = 0;
  for (const [key, g] of unitMap) {
    if (g.length < 2) continue;
    unitGroups += 1;
    const scored = pickKeep(g);
    console.log(`UNIT keep ${scored[0].r.name} @ ${scored[0].r.unit_name} ; drop ${scored.length - 1}`);
    for (const d of scored.slice(1)) toDelete.push(d.r.id);
  }
  for (const [key, g] of pegMap) {
    if (g.length < 2) continue;
    pegGroups += 1;
    const scored = pickKeep(g);
    console.log(`INDIVIDU keep ${scored[0].r.name} @ ${scored[0].r.jabatan} ; drop ${scored.length - 1}`);
    for (const d of scored.slice(1)) toDelete.push(d.r.id);
  }

  const ids = [...new Set(toDelete)];
  console.log(`Mode: ${DRY ? 'DRY-RUN' : 'WRITE'} | unit groups ${unitGroups} | individu groups ${pegGroups} | delete ${ids.length}`);
  if (DRY || !ids.length) process.exit(0);

  const ts = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
  const backup = `kpis_backup_dedupe_${ts}`;
  await db.query(`CREATE TABLE \`${backup}\` AS SELECT * FROM kpis WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
  await db.query(`DELETE FROM kpis WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
  console.log('backup', backup, 'deleted', ids.length);
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
