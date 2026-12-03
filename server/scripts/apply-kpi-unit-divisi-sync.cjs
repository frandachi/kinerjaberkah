#!/usr/bin/env node
/**
 * Terapkan sync payload validasi Excel → KPI Unit (update monthly/bobot/rename + insert missing).
 * Usage: node scripts/apply-kpi-unit-divisi-sync.cjs /path/to/kpi_unit_divisi_sync_payload.json
 */
const fs = require('fs');
const path = require('path');
const db = require('../db');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
const PIC = 'from-validasi-excel-unit-divisi';

function parseJson(v) {
  if (!v) return {};
  if (typeof v === 'object') return v;
  try {
    return JSON.parse(v);
  } catch {
    return {};
  }
}

function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace('%', '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function scaleExcelToDb(excelV, dbV) {
  const e = num(excelV);
  const d = num(dbV);
  if (e === null) return null;
  if (d !== null && Math.abs(e) > 1e-12 && Math.abs(d) > 1e-12) {
    if (Math.abs(e * 100 - d) <= Math.max(0.15, Math.abs(d) * 0.002)) return Math.round(e * 100 * 1e8) / 1e8;
    if (Math.abs(e - d * 100) <= Math.max(0.15, Math.abs(e) * 0.002)) return e;
  }
  // no db reference: keep large values; ratios (0,1] often mean percent in this workbook
  if (d === null && Math.abs(e) > 0 && Math.abs(e) <= 1) return Math.round(e * 100 * 1e8) / 1e8;
  return e;
}

function jabatanFor(unitName, unitType) {
  if (unitType === 'divisi') return `Pemimpin ${unitName}`;
  if (unitType === 'departemen') return `Pemimpin ${unitName}`;
  if (unitType === 'ukk') return `Pemimpin ${unitName}`;
  if (unitType === 'unit') return `Pemimpin ${unitName}`;
  if (unitType === 'project') return `Pemimpin ${unitName}`;
  return `Pemimpin ${unitName}`;
}

async function syncUnitFromPemimpin(unitName, unitType) {
  // Copy pemimpin pegawai rows → KPI Unit
  const [heads] = await db.query(
    `SELECT * FROM kpis
     WHERE unit_name = ? AND COALESCE(unit_type,'') = 'pegawai'
       AND (jabatan LIKE 'Pemimpin %' OR jabatan LIKE 'Pj.%Pemimpin %' OR jabatan LIKE 'Pj. Pemimpin %')
     ORDER BY CASE WHEN jabatan LIKE 'Pj.%' THEN 1 ELSE 0 END, id`,
    [unitName]
  );
  if (!heads.length) return { inserted: 0 };
  // group by jabatan pick first complete set via weight sum ~100
  const byJab = new Map();
  for (const r of heads) {
    const j = r.jabatan || '';
    if (!byJab.has(j)) byJab.set(j, []);
    byJab.get(j).push(r);
  }
  let best = [];
  for (const rows of byJab.values()) {
    const w = rows.reduce((s, r) => s + (parseFloat(r.weight) || 0), 0);
    if (Math.abs(w - 100) <= Math.abs((best.reduce((s, r) => s + (parseFloat(r.weight) || 0), 0)) - 100)) {
      best = rows;
    }
  }
  await db.query(`DELETE FROM kpis WHERE unit_name = ? AND unit_type = ?`, [unitName, unitType]);
  let inserted = 0;
  const jab = jabatanFor(unitName, unitType);
  for (const src of best) {
    const id = `kpi_unit_${Date.now()}_${inserted}_${Math.floor(Math.random() * 1e6)}`;
    await db.query(
      `INSERT INTO kpis (
        id, kpi_code, name, perspective, unit, polarity, target, actual, weight,
        unit_name, jabatan, strategy_id, monthly_data, monthly_target, unit_type,
        parent_kpi_id, parent_kpi_manual, pic, status, description, formula, objective, manual_indeks
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id,
        src.kpi_code || null,
        src.name,
        src.perspective,
        src.unit,
        src.polarity || 'maximize',
        src.target,
        src.actual,
        src.weight,
        unitName,
        jab,
        src.strategy_id || null,
        typeof src.monthly_data === 'string' ? src.monthly_data : JSON.stringify(parseJson(src.monthly_data)),
        typeof src.monthly_target === 'string' ? src.monthly_target : JSON.stringify(parseJson(src.monthly_target)),
        unitType,
        src.parent_kpi_id || src.kpi_code || null,
        src.parent_kpi_manual || null,
        PIC,
        'Draft',
        src.description || null,
        src.formula || null,
        src.objective || null,
        src.manual_indeks || null,
      ]
    );
    inserted += 1;
  }
  return { inserted };
}

async function main() {
  const payloadPath = process.argv[2] || path.join(__dirname, '../../docs/kpi_unit_divisi_sync_payload.json');
  const payload = JSON.parse(fs.readFileSync(payloadPath, 'utf8'));
  const updates = (payload.updates || []).filter((u) => u.unit_name !== 'Unit Usaha Syariah');

  // 1) Ensure missing units exist via copy from pemimpin
  for (const unit of [
    { unit_name: 'Divisi Operasional', unit_type: 'divisi' },
    { unit_name: 'Unit Anti Fraud', unit_type: 'unit' },
  ]) {
    const [cnt] = await db.query(
      `SELECT COUNT(*) c FROM kpis WHERE unit_name=? AND unit_type=?`,
      [unit.unit_name, unit.unit_type]
    );
    if (!(cnt[0] && cnt[0].c > 0)) {
      const r = await syncUnitFromPemimpin(unit.unit_name, unit.unit_type);
      console.log('seed_unit', unit.unit_name, r);
    }
  }

  let updated = 0;
  let inserted = 0;
  let renamed = 0;

  for (const u of updates) {
    if (u.action === 'update' && u.id) {
      const [rows] = await db.query(`SELECT id, name, unit, monthly_data, monthly_target, weight FROM kpis WHERE id=?`, [u.id]);
      if (!rows.length) continue;
      const cur = rows[0];
      const md = parseJson(cur.monthly_data);
      const mt = parseJson(cur.monthly_target);
      for (const m of MONTHS) {
        if (u.monthly_data && Object.prototype.hasOwnProperty.call(u.monthly_data, m)) {
          md[m] = scaleExcelToDb(u.monthly_data[m], md[m]);
        }
        if (u.monthly_target && Object.prototype.hasOwnProperty.call(u.monthly_target, m)) {
          mt[m] = scaleExcelToDb(u.monthly_target[m], mt[m]);
        }
      }
      const newName = u.rename_to || u.excel_name || cur.name;
      const weight = num(u.weight) != null ? u.weight : cur.weight;
      await db.query(
        `UPDATE kpis SET name=?, weight=?, monthly_data=?, monthly_target=?, pic=COALESCE(pic, ?) WHERE id=?`,
        [newName, weight, JSON.stringify(md), JSON.stringify(mt), PIC, u.id]
      );
      updated += 1;
      if (u.rename_to && u.rename_to !== cur.name) renamed += 1;
      continue;
    }

    if (u.action === 'insert') {
      // try match after seed
      const [exist] = await db.query(
        `SELECT id, name, monthly_data, monthly_target, weight, unit FROM kpis
         WHERE unit_name=? AND unit_type=? AND LOWER(TRIM(name))=LOWER(TRIM(?)) LIMIT 1`,
        [u.unit_name, u.unit_type, u.name]
      );
      if (exist.length) {
        const cur = exist[0];
        const md = parseJson(cur.monthly_data);
        const mt = parseJson(cur.monthly_target);
        for (const m of MONTHS) {
          if (u.monthly_data && u.monthly_data[m] != null) md[m] = scaleExcelToDb(u.monthly_data[m], md[m]);
          if (u.monthly_target && u.monthly_target[m] != null) mt[m] = scaleExcelToDb(u.monthly_target[m], mt[m]);
        }
        await db.query(`UPDATE kpis SET weight=?, monthly_data=?, monthly_target=? WHERE id=?`, [
          u.weight != null ? u.weight : cur.weight,
          JSON.stringify(md),
          JSON.stringify(mt),
          cur.id,
        ]);
        updated += 1;
        continue;
      }

      const id = `kpi_unit_${Date.now()}_${inserted}_${Math.floor(Math.random() * 1e6)}`;
      const md = {};
      const mt = {};
      for (const m of MONTHS) {
        if (u.monthly_data && u.monthly_data[m] != null) md[m] = scaleExcelToDb(u.monthly_data[m], null);
        if (u.monthly_target && u.monthly_target[m] != null) mt[m] = scaleExcelToDb(u.monthly_target[m], null);
      }
      await db.query(
        `INSERT INTO kpis (
          id, name, perspective, unit, polarity, target, actual, weight,
          unit_name, jabatan, monthly_data, monthly_target, unit_type, pic, status
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          id,
          u.name,
          u.perspective || null,
          'percentage',
          'maximize',
          u.target != null ? String(u.target) : null,
          0,
          u.weight || 0,
          u.unit_name,
          jabatanFor(u.unit_name, u.unit_type),
          JSON.stringify(md),
          JSON.stringify(mt),
          u.unit_type,
          PIC,
          'Draft',
        ]
      );
      inserted += 1;
    }
  }

  console.log(JSON.stringify({ updated, inserted, renamed, total_payload: updates.length }, null, 2));
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
