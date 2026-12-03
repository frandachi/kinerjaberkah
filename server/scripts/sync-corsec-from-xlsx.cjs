#!/usr/bin/env node
/**
 * Samakan KPI Individu (pemimpin) + Unit Divisi Corporate Secretary dengan Corsec.xlsx.
 * Menjaga skala R/T konsisten (hindari realisasi rasio vs target persen).
 */
const fs = require('fs');
const path = require('path');
const db = require('../db');
const { computeYtdActual, normalizeUnit } = require('../lib/kpi-scoring');
const { syncKpiUnitFromPemimpin } = require('../lib/sync-kpi-unit-from-pemimpin');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
const UNIT_NAME = 'Divisi Corporate Secretary';

function normName(s) {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/\xa0/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/bank sumut/g, 'bank sumut')
    .replace(/positive media sentiment/g, 'meningkatkan eksposur media positif');
}

function num(v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function isPercentKpiName(name) {
  const n = String(name || '').toLowerCase();
  // KPI Corsec yang di Excel ditulis rasio (0.95 / 1.51) → simpan persen di DB
  return /followers|keterbukaan|media|eksposur|rbb|sla|tindak lanjut|positive/.test(n);
}

function isAbsoluteKpiName(name) {
  const n = String(name || '').toLowerCase();
  return /efisiensi|csr bank|csr yang|reputational|reputional|issue resolution|kepuasan|corporate image|culture|employee integrity/.test(
    n
  );
}

/** Samakan skala R/T per KPI agar tidak campur rasio vs persen. */
function scalePair(name, md, mt) {
  const outMd = {};
  const outMt = {};
  const forcePct = isPercentKpiName(name) && !isAbsoluteKpiName(name);
  for (const m of MONTHS) {
    let r = num(md[m]);
    let t = num(mt[m]);
    if (r == null && t == null) continue;
    if (forcePct) {
      // nilai Excel rasio (umumnya ≤3 untuk pencapaian >100%) → ×100
      if (r != null && Math.abs(r) <= 5) r = Math.round(r * 100 * 1e8) / 1e8;
      if (t != null && Math.abs(t) <= 5) t = Math.round(t * 100 * 1e8) / 1e8;
    }
    // KPI absolut (indeks/CSR/reputasi/efisiensi): jangan pernah ×100 otomatis
    if (r != null) outMd[m] = r;
    if (t != null) outMt[m] = t;
  }
  return { monthly_data: outMd, monthly_target: outMt };
}

function parsePayload(parsedPath) {
  const rows = JSON.parse(fs.readFileSync(parsedPath, 'utf8'));
  return rows.map((k) => {
    const name =
      /positive media sentiment/i.test(k.name)
        ? 'Meningkatkan Eksposur Media Positif'
        : k.name.replace(/Bank Sumut/i, 'Bank SUMUT');
    const scaled = scalePair(name, k.monthly_data || {}, k.monthly_target || {});
    return {
      name,
      nameKey: normName(name),
      weight: k.weight,
      target_raw: k.target_raw,
      perspective: k.perspective,
      ...scaled,
      excel_scores: k.excel_scores || {},
    };
  });
}

async function loadRows(unitType) {
  const [rows] = await db.query(
    `SELECT * FROM kpis
     WHERE unit_name = ?
       AND unit_type = ?
       AND jabatan LIKE 'Pemimpin Divisi Corporate Secretary%'
     ORDER BY name`,
    [UNIT_NAME, unitType]
  );
  return rows;
}

function matchRow(rows, excelKey) {
  const map = new Map(rows.map((r) => [normName(r.name), r]));
  if (map.has(excelKey)) return map.get(excelKey);
  for (const [k, r] of map) {
    if (k.includes(excelKey) || excelKey.includes(k)) return r;
  }
  return null;
}

async function applyToType(unitType, excelKpis) {
  const rows = await loadRows(unitType);
  let updated = 0;
  const used = new Set();
  for (const ek of excelKpis) {
    const row = matchRow(rows, ek.nameKey);
    if (!row) {
      console.log('MISSING', unitType, ek.name);
      continue;
    }
    used.add(row.id);
    const unit = normalizeUnit(row.unit);
    const actual = computeYtdActual(unit, ek.monthly_data);
    await db.query(
      `UPDATE kpis SET name=?, weight=?, monthly_data=?, monthly_target=?, actual=?, perspective=COALESCE(?, perspective)
       WHERE id=?`,
      [
        ek.name,
        ek.weight,
        JSON.stringify(ek.monthly_data),
        JSON.stringify(ek.monthly_target),
        actual,
        ek.perspective || null,
        row.id,
      ]
    );
    updated += 1;
  }
  const extras = rows.filter((r) => !used.has(r.id));
  return { updated, extras: extras.map((r) => r.name), count: rows.length };
}

async function main() {
  const parsedPath =
    process.argv[2] || path.join(__dirname, '../../docs/corsec_parsed.json');
  const excelKpis = parsePayload(parsedPath);
  console.log('excel_kpis', excelKpis.length);
  // show RBB scaled
  const rbb = excelKpis.find((k) => /rbb/i.test(k.name));
  console.log('RBB sample', rbb && { Jan: rbb.monthly_data.Jan, T: rbb.monthly_target.Jan, Feb: rbb.monthly_data.Feb });

  // Hanya update Individu; KPI Unit harus ikut sync dari pemimpin (bukan tulis ganda ke divisi).
  const individu = await applyToType('pegawai', excelKpis);
  const unitSync = await syncKpiUnitFromPemimpin(db);
  console.log(JSON.stringify({ individu, unitSync: {
    deleted: unitSync.deleted,
    deletedUpload: unitSync.deletedUpload,
    inserted: unitSync.inserted,
    unitCount: unitSync.unitCount,
  } }, null, 2));
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
