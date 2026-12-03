#!/usr/bin/env node
/**
 * 1) Hapus simbol awalan (#, *, •, dll) dari nama KPI
 * 2) Generate / assign kpi_code master (KPI-FIN-xx, KPI-CUS-xx, …)
 * 3) Laporkan duplikat nama (setelah dibersihkan)
 *
 * Usage (di server):
 *   node scripts/fix-kpi-codes-and-names.js
 *   node scripts/fix-kpi-codes-and-names.js --dry-run
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const db = require('../db');
const {
  stripNameSymbols,
  normalizeNameKey,
  setupAllMasterKpis,
} = require('../lib/kpi-master');

const DRY = process.argv.includes('--dry-run');

async function main() {
  console.log('=== Fix KPI codes & names ===');
  console.log('Mode:', DRY ? 'DRY-RUN' : 'WRITE');

  const [rows] = await db.query(
    `SELECT id, name, kpi_code, perspective, unit_type, unit_name, jabatan
     FROM kpis
     ORDER BY name ASC, id ASC`
  );

  const dirty = rows.filter((r) => {
    const cleaned = stripNameSymbols(r.name);
    return cleaned !== String(r.name || '').trim() || cleaned !== String(r.name || '');
  });

  console.log(`\nKPI dengan simbol di nama: ${dirty.length}`);

  let renamed = 0;
  if (!DRY) {
    for (const r of dirty) {
      const cleaned = stripNameSymbols(r.name);
      if (!cleaned || cleaned === r.name) continue;
      await db.query('UPDATE kpis SET name = ? WHERE id = ?', [cleaned, r.id]);
      renamed += 1;
    }
    // master_kpis table juga
    try {
      const [masters] = await db.query('SELECT code, name FROM master_kpis');
      for (const m of masters) {
        const cleaned = stripNameSymbols(m.name);
        if (cleaned && cleaned !== m.name) {
          await db.query('UPDATE master_kpis SET name = ? WHERE code = ?', [cleaned, m.code]);
        }
      }
    } catch (e) {
      console.warn('master_kpis rename skip:', e.message);
    }
  } else {
    dirty.slice(0, 20).forEach((r) => {
      console.log(`  "${r.name}" → "${stripNameSymbols(r.name)}"`);
    });
    if (dirty.length > 20) console.log(`  … +${dirty.length - 20} lainnya`);
  }
  console.log(`Nama dibersihkan: ${DRY ? dirty.length + ' (preview)' : renamed}`);

  // Duplikat: exact name setelah strip
  const [after] = await db.query(
    `SELECT name, COUNT(*) AS c,
            GROUP_CONCAT(DISTINCT COALESCE(unit_type,'') SEPARATOR '|') AS types,
            GROUP_CONCAT(DISTINCT COALESCE(unit_name,'') ORDER BY unit_name SEPARATOR ' · ') AS units
     FROM kpis
     WHERE COALESCE(unit_type,'') <> 'master'
     GROUP BY name
     HAVING COUNT(*) > 1
     ORDER BY c DESC, name ASC`
  );

  console.log(`\n=== Duplikat nama exact (bukan master): ${after.length} nama ===`);
  after.slice(0, 40).forEach((r) => {
    console.log(`  [${r.c}x] ${r.name}`);
    console.log(`         types=${r.types} | units=${String(r.units || '').slice(0, 120)}`);
  });
  if (after.length > 40) console.log(`  … +${after.length - 40} nama lain`);

  // Near-duplicate: sama setelah normalize (lowercase) tapi beda penulisan
  const byKey = new Map();
  const [allNames] = await db.query(
    `SELECT DISTINCT name FROM kpis WHERE COALESCE(unit_type,'') <> 'master'`
  );
  for (const r of allNames) {
    const key = normalizeNameKey(r.name);
    if (!key) continue;
    if (!byKey.has(key)) byKey.set(key, new Set());
    byKey.get(key).add(r.name);
  }
  const near = [...byKey.entries()].filter(([, set]) => set.size > 1);
  console.log(`\n=== Near-duplicate (beda spelling, sama arti): ${near.length} ===`);
  near.slice(0, 30).forEach(([key, set]) => {
    console.log(`  key="${key}"`);
    [...set].forEach((n) => console.log(`    - ${n}`));
  });

  // Generate codes
  let setupResult = null;
  if (!DRY) {
    console.log('\n=== Generate / assign kpi_code (setupAllMasterKpis) ===');
    setupResult = await setupAllMasterKpis(db);
    console.log(setupResult);
  } else {
    console.log('\n(DRY-RUN) skip setupAllMasterKpis');
  }

  const [stillNull] = await db.query(
    `SELECT COUNT(*) AS n FROM kpis
     WHERE COALESCE(unit_type,'') <> 'master'
       AND (kpi_code IS NULL OR kpi_code = '' OR kpi_code LIKE '%??%')`
  );
  const [sample] = await db.query(
    `SELECT kpi_code, name, perspective
     FROM kpis
     WHERE name LIKE '%Akuisisi Pengguna Digital%' OR name LIKE '%Akusisi Merchant%'
        OR name LIKE '%Leadtime Penyusunan%' OR name LIKE '%Ketersediaan Infrastruktur%'
     ORDER BY name LIMIT 20`
  );

  console.log('\nKPI masih tanpa kode:', stillNull[0].n);
  console.log('Sample setelah fix:');
  sample.forEach((r) => console.log(`  ${r.kpi_code || 'NULL'} | ${r.name}`));

  console.log('\n✅ Selesai');
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
