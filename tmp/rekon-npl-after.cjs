#!/usr/bin/env node
/**
 * Rekon NPL Average Index Excel vs app setelah perbaikan skala.
 */
const db = require('../server/db');
const scoring = require('../server/lib/kpi-scoring');
const fs = require('fs');

const maps = JSON.parse(fs.readFileSync('/tmp/kb-unit-maps.json', 'utf8'));
const excel = JSON.parse(fs.readFileSync('/tmp/kb-npl-excel.json', 'utf8'));
const A = maps.A || {};

function nU(s) {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}
function rU(s) {
  const k = nU(s);
  return A[k] || k;
}
function parseMaybe(v) {
  if (v == null) return {};
  if (typeof v === 'object') return v;
  try {
    return JSON.parse(v || '{}');
  } catch {
    return {};
  }
}
function expand(name) {
  let s = String(name || '')
    .replace(/\([^)]*\)/g, '')
    .trim();
  if (/^KCPS\b/i.test(s)) s = s.replace(/^KCPS\b/i, 'Cabang Pembantu Syariah');
  else if (/^KCP\b/i.test(s)) s = s.replace(/^KCP\b/i, 'Cabang Pembantu');
  else if (/^KC\b/i.test(s)) s = s.replace(/^KC\b/i, 'Cabang');
  return s;
}

/** Untuk 1 KPI: skor aggregate = indeks YTD (hasil = bobot×indeks/100). */
function nplIndeks(kpi) {
  const w = parseFloat(kpi.weight) || 0;
  if (w <= 0) return null;
  const s = scoring.summarizeKpiSet([kpi]);
  if (!s || !s.scoredCount) return null;
  return Math.round(s.skor * 10000) / 10000;
}

(async () => {
  const [rows] = await db.query(`
    SELECT id, unit_name, name, unit, polarity, weight, target, monthly_data, monthly_target, manual_indeks, perspective
    FROM kpis
    WHERE (name LIKE '%NPL%' OR name LIKE '%NPF%')
      AND name NOT LIKE '%Hasil Penagihan%'
  `);

  const appIdx = new Map();
  const dupCheck = new Map();

  for (const row of rows) {
    const kpi = {
      id: row.id,
      name: row.name,
      unit: row.unit,
      polarity: row.polarity || 'minimize_c',
      weight: row.weight,
      target: row.target,
      perspective: row.perspective,
      monthly_data: parseMaybe(row.monthly_data),
      monthly_target: parseMaybe(row.monthly_target),
      manual_indeks: row.manual_indeks,
    };
    const idx = nplIndeks(kpi);
    const key = nU(row.unit_name);
    const entry = { unit: row.unit_name, indeks: idx, name: row.name, id: row.id, w: row.weight };
    if (!appIdx.has(key)) appIdx.set(key, entry);
    else {
      const cur = appIdx.get(key);
      if (/^npl gross$/i.test(row.name) && !/^npl gross$/i.test(cur.name)) appIdx.set(key, entry);
    }
    if (!dupCheck.has(key)) dupCheck.set(key, []);
    dupCheck.get(key).push({ name: row.name, id: row.id, w: row.weight });
  }

  const joined = [];
  const missing = [];
  for (const ex of excel) {
    const key = nU(expand(ex.nama));
    let hit = appIdx.get(key) || appIdx.get(nU(ex.nama)) || appIdx.get(rU(key));
    if (!hit) {
      for (const [k, v] of appIdx) {
        if (k.includes(key) || key.includes(k)) {
          hit = v;
          break;
        }
      }
    }
    if (!hit) {
      missing.push(ex.nama);
      continue;
    }
    const delta = ex.npl_excel - (hit.indeks ?? 0);
    const abs = Math.abs(delta);
    joined.push({
      excel: ex.nama,
      appUnit: hit.unit,
      excelNpl: ex.npl_excel,
      appNpl: hit.indeks,
      delta: Math.round(delta * 10000) / 10000,
      abs,
      cause: abs < 0.05 ? 'match' : 'mismatch',
      kpi: hit.name,
    });
  }

  const mismatches = joined.filter((j) => j.abs >= 0.05).sort((a, b) => b.abs - a.abs);
  const dups = [...dupCheck.entries()]
    .filter(([, v]) => v.length > 1)
    .map(([k, v]) => ({ key: k, names: v }));

  const summary = {
    excelRows: excel.length,
    matchedJoined: joined.length,
    missingInApp: missing.length,
    exact: joined.filter((j) => j.abs < 0.05).length,
    within_0_3: joined.filter((j) => j.abs <= 0.3).length,
    within_0_5: joined.filter((j) => j.abs <= 0.5).length,
    mismatchCount: mismatches.length,
    duplicateNplUnitKeys: dups.length,
  };

  fs.writeFileSync('/tmp/kb-npl-rekon-after.json', JSON.stringify({ summary, mismatches, missing, dups }, null, 2));
  console.log(JSON.stringify({ summary, topMismatch: mismatches.slice(0, 25), missing: missing.slice(0, 10), dups }, null, 2));
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
