#!/usr/bin/env node
/**
 * Excel menyimpan rasio pertumbuhan sebagai desimal (0.67), bukan poin persen (67.16).
 * Ubah realisasi/target KPI "Pertumbuhan O/S Pembiayaan*" yang masih skala % poin → /100.
 *
 * Dry-run: node scripts/fix-pertumbuhan-pembiayaan-decimal.cjs
 * Apply:   node scripts/fix-pertumbuhan-pembiayaan-decimal.cjs --write
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mysql = require('mysql2/promise');

const WRITE = process.argv.includes('--write');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];

function parseJson(v, fb = {}) {
  if (!v) return { ...fb };
  if (typeof v === 'object') return { ...v };
  try {
    return JSON.parse(v) || { ...fb };
  } catch {
    return { ...fb };
  }
}

function round4(n) {
  return Math.round((n + Number.EPSILON) * 10000) / 10000;
}

function scaleMap(obj) {
  const out = { ...obj };
  let changed = 0;
  for (const m of MONTHS) {
    if (out[m] === undefined || out[m] === null || out[m] === '') continue;
    const n = parseFloat(String(out[m]).replace(',', '.'));
    if (!Number.isFinite(n)) continue;
    // Semua nilai % poin → desimal Excel (67.16→0.6716, 1.28→0.0128)
    out[m] = String(round4(n / 100));
    changed += 1;
  }
  return { out, changed };
}

function looksLikePercentPoints(row, md, mt) {
  const vals = [];
  for (const src of [md, mt]) {
    for (const m of MONTHS) {
      const n = parseFloat(src[m]);
      if (Number.isFinite(n)) vals.push(Math.abs(n));
    }
  }
  const t = parseFloat(row.target);
  if (Number.isFinite(t) && t !== 0) vals.push(Math.abs(t));
  if (!vals.length) return false;
  const maxAbs = Math.max(...vals);
  // Jutaan/currency tersalah-satuan → jangan /100
  if (maxAbs > 200) return false;
  // Ada nilai > 1.5 yang masih skala poin persen
  return vals.some((v) => v > 1.5);
}

async function main() {
  const pool = await mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS || process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  const [rows] = await pool.query(
    `SELECT id, name, unit, target, actual, monthly_data, monthly_target, unit_name, unit_type
     FROM kpis
     WHERE name LIKE '%Pertumbuhan O/S Pembiayaan%'
       AND name NOT LIKE '%Kredit/Pembiayaan%'`
  );

  let updated = 0;
  for (const row of rows) {
    const md = parseJson(row.monthly_data);
    const mt = parseJson(row.monthly_target);
    if (!looksLikePercentPoints(row, md, mt)) {
      console.log('SKIP', row.id, row.unit_name, 'unit=', row.unit, '(bukan skala % poin)');
      continue;
    }
    const mdS = scaleMap(md);
    const mtS = scaleMap(mt);
    let target = row.target;
    let actual = row.actual;
    const tNum = parseFloat(String(target ?? '').replace(',', '.'));
    const aNum = parseFloat(String(actual ?? '').replace(',', '.'));
    if (Number.isFinite(tNum) && tNum !== 0) target = String(round4(tNum / 100));
    if (Number.isFinite(aNum) && aNum !== 0) actual = String(round4(aNum / 100));

    console.log(
      (WRITE ? 'FIX' : 'DRY'),
      row.unit_type,
      row.unit_name,
      'JanR',
      md.Jan,
      '→',
      mdS.out.Jan,
      'target',
      row.target,
      '→',
      target,
      'mdCh',
      mdS.changed,
      'mtCh',
      mtS.changed
    );

    if (WRITE) {
      await pool.query(
        `UPDATE kpis SET monthly_data=?, monthly_target=?, target=?, actual=?, unit='percentage' WHERE id=?`,
        [JSON.stringify(mdS.out), JSON.stringify(mtS.out), target, actual, row.id]
      );
      updated += 1;
    }
  }

  console.log(WRITE ? `Updated ${updated} rows` : `Dry-run done (${rows.length} candidates). Pass --write to apply.`);
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
