#!/usr/bin/env node
/**
 * Terapkan payload Nilai Kantor Cabang 3 → KPI Unit
 * (Cabkor / Cabang / Capem / KK).
 *
 * - Cabkor & Cabang (ada di sheet Kantor Cabang): upsert penuh realisasi/target Jan–Okt
 * - Capem & KK (dari Kode Kantor): pastikan skorcard Parameter ada;
 *   isi bulanan hanya jika sudah ada data pemimpin yang cocok nama KPI (tidak mengarang angka)
 *
 * Usage:
 *   node scripts/apply-nilai-kantor-cabang3.cjs /tmp/nilai-kantor-cabang3-payload.json [--dry]
 *   node scripts/apply-nilai-kantor-cabang3.cjs --parse [xlsx] [--dry]
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const db = require('../db');
const { parseWorkbook, excelNameToApp } = require('./parse-nilai-kantor-cabang3.cjs');
const { computeKpiYtdScores } = require('../lib/kpi-scoring');
const { ensureMasterCodeForKpi, normalizeNameForContext, groupKeyForName } = require('../lib/kpi-master');

const PIC = 'from-nilai-kantor-cabang';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];

const unitAliasesCompact = require('../lib/unit-aliases.json');
const unitKantorMaster = require('../lib/unit-kantor-master.json');
const UNIT_ALIASES = {
  'cabang rantauprapat': 'Cabang Rantauprapat',
  'cabang rantau prapat': 'Cabang Rantauprapat',
  'cabang koordinator medan': 'Cabang Utama Medan',
  'cabang utama medan': 'Cabang Utama Medan',
  'cabang koordinator pematang siantar': 'Cabang Pematang Siantar',
  'cabang koordinator p sidimpuan': 'Cabang P. Sidimpuan',
  'cabang koordinator p. sidimpuan': 'Cabang P. Sidimpuan',
  'cabang koordinator padang sidimpuan': 'Cabang P. Sidimpuan',
  'cabang koordinator padang sidempuan': 'Cabang P. Sidimpuan',
  'cabang p. sidimpuan': 'Cabang P. Sidimpuan',
  'cabang padang sidempuan': 'Cabang P. Sidimpuan',
  'cabang syariah padang sidimpuan': 'Cabang Syariah Padang Sidimpuan',
  'cabang pembantu seribu dolok': 'Cabang Pembantu Saribu Dolok',
  'cabang pembantu saribu dolok': 'Cabang Pembantu Saribu Dolok',
  'cabang pembantu saribudolok': 'Cabang Pembantu Saribu Dolok',
  'cabang pembantu kualuh leidong': 'Cabang Pembantu Kualuh Leidong',
  'cabang pembantu leidong': 'Cabang Pembantu Kualuh Leidong',
  'cabang pembantu ledong': 'Cabang Pembantu Kualuh Leidong',
  'cabang pembantu alasa': 'Cabang Pembantu Alasa',
};

function normKey(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function displayUnit(name) {
  const raw = String(name || '').trim();
  if (!raw) return raw;
  const hit = UNIT_ALIASES[raw.toLowerCase()];
  if (hit) return hit;
  const ck = unitAliasesCompact[normKey(raw)] || normKey(raw);
  // Cocokkan ke master unit kantor (kode / nama)
  for (const meta of Object.values(unitKantorMaster || {})) {
    if (normKey(meta.name) === ck) return meta.name;
  }
  if (/^\d+$/.test(raw) && unitKantorMaster[raw]) return unitKantorMaster[raw].name;
  for (const v of Object.values(UNIT_ALIASES)) {
    if (normKey(v) === ck) return v;
  }
  return raw;
}

function jabatanFor(unitName, unitType) {
  const u = String(unitName || '').trim();
  // FE isPemimpinUK: butuh "pemimpin cabang" atau "pemimpin capem"
  if (/^Kantor Kas\b/i.test(u) || unitType === 'kk') return `Pemimpin Capem ${u}`;
  if (/^Cabang Pembantu\b/i.test(u) || unitType === 'kcp') return `Pemimpin ${u}`;
  return `Pemimpin ${u}`;
}

function parseJson(v) {
  if (!v) return {};
  if (typeof v === 'object') return v;
  try {
    return JSON.parse(v);
  } catch {
    return {};
  }
}

function skorAkhir(kpis) {
  let sw = 0;
  let sh = 0;
  let scored = 0;
  for (const k of kpis) {
    const w = parseFloat(k.weight) || 0;
    const { hasil, scored: sc } = computeKpiYtdScores(k);
    sw += w;
    sh += hasil || 0;
    if (sc) scored += 1;
  }
  return { skor: sw > 0 ? (sh / sw) * 100 : 0, scored };
}

function kategori(score) {
  const n = Number(score);
  if (n >= 4.51) return 'Istimewa';
  if (n >= 3.76) return 'Sangat Baik';
  if (n >= 2.51) return 'Baik';
  if (n >= 1.51) return 'Cukup Baik';
  return 'Kurang';
}

async function loadExistingUnitNames(conn) {
  const [rows] = await conn.query(
    `SELECT DISTINCT unit_name FROM kpis
     WHERE unit_name IS NOT NULL AND TRIM(unit_name) <> ''`
  );
  const [peg] = await conn.query(
    `SELECT DISTINCT unit_name FROM pegawai
     WHERE unit_name IS NOT NULL AND TRIM(unit_name) <> ''`
  );
  const map = new Map(); // norm -> canonical existing name
  for (const r of [...rows, ...peg]) {
    const n = String(r.unit_name || '').trim();
    if (!n) continue;
    const k = normKey(n);
    if (!map.has(k)) map.set(k, n);
  }
  return map;
}

function resolveUnitName(preferred, existingMap) {
  const disp = displayUnit(preferred);
  const k = normKey(disp);
  if (existingMap.has(k)) return existingMap.get(k);
  // try without "kantor kas" vs "cabang pembantu"
  const alt = disp.replace(/^Kantor Kas\s+/i, 'Cabang Pembantu ');
  if (existingMap.has(normKey(alt))) return existingMap.get(normKey(alt));
  const alt2 = disp.replace(/^Cabang Pembantu\s+/i, 'Kantor Kas ');
  if (existingMap.has(normKey(alt2))) return existingMap.get(normKey(alt2));
  return disp;
}

function buildKpiRow({ id, kpi, unitName, unitType, picName, kpiCode }) {
  return {
    id,
    kpi_code: kpiCode || null,
    name: kpi.name,
    perspective: /Culture|Integrity|Audit|Temuan/i.test(kpi.name)
      ? 'Learning & Growth'
      : /NPL|Kol\.1|Kredit|Aset|Laba|DPK|Pembiayaan|Cost|Efisiensi/i.test(kpi.name)
        ? 'Financial'
        : 'Internal Process',
    unit: kpi.unit,
    polarity: kpi.polarity,
    target: null,
    actual: null,
    weight: kpi.weight,
    unit_name: unitName,
    jabatan: jabatanFor(unitName, unitType),
    strategy_id: null,
    monthly_data: JSON.stringify(kpi.monthly_data || {}),
    monthly_target: JSON.stringify(kpi.monthly_target || {}),
    unit_type: unitType,
    parent_kpi_id: null,
    parent_kpi_manual: null,
    pic: PIC,
    status: 'Active',
    description: picName ? `PIC KPI: ${picName}` : null,
    formula: null,
    objective: null,
    sort_order: 0,
    manual_indeks: null,
  };
}

async function upsertUnitKpis(conn, { unitName, unitType, kpis, picName, dry, codeCache }) {
  if (dry) {
    return { deleted: 0, inserted: kpis.length, unitName, unitType };
  }
  const [del] = await conn.query(
    `DELETE FROM kpis
     WHERE unit_name = ?
       AND COALESCE(unit_type,'') IN ('kck','kc','kcp','kk')
       AND (
         pic = ?
         OR COALESCE(pic,'') = 'from-individu-pemimpin'
         OR COALESCE(pic,'') = ''
       )`,
    [unitName, PIC]
  );
  let n = 0;
  const values = [];
  for (const kpi of kpis) {
    const ctx = { unitName, unitType, jabatan: '' };
    const effectiveName = normalizeNameForContext(kpi.name, ctx);
    const cacheKey = groupKeyForName(effectiveName) || String(effectiveName || '').trim().toLowerCase();
    let kpiCode = codeCache.get(cacheKey);
    if (!kpiCode) {
      kpiCode = await ensureMasterCodeForKpi(conn, {
        name: effectiveName,
        perspective: /Culture|Integrity|Audit|Temuan/i.test(kpi.name)
          ? 'learning_growth'
          : 'financial',
        unit: kpi.unit,
        polarity: kpi.polarity,
        ...ctx,
      });
      if (kpiCode) codeCache.set(cacheKey, kpiCode);
    }
    const id = `kpi_nkc_${Date.now()}_${n}_${Math.floor(Math.random() * 1e6)}`;
    n += 1;
    const row = buildKpiRow({ id, kpi, unitName, unitType, picName, kpiCode });
    row.name = effectiveName;
    row.parent_kpi_id = kpiCode || null;
    values.push(row);
  }
  if (!values.length) return { deleted: del.affectedRows || 0, inserted: 0, unitName, unitType };

  const fields = Object.keys(values[0]);
  await conn.query(`INSERT INTO kpis (${fields.join(',')}) VALUES ?`, [
    values.map((row) => fields.map((f) => row[f])),
  ]);
  return { deleted: del.affectedRows || 0, inserted: values.length, unitName, unitType };
}

function paramToEmptyKpis(params) {
  return params.map((p) => ({
    name: p.name,
    weight: p.weight,
    polarity: p.polarity,
    unit: p.unit,
    monthly_data: {},
    monthly_target: {},
    filledMonths: 0,
  }));
}

/** Ambil monthly dari KPI individu/pemimpin existing bila Capem/KK belum punya angka di Excel. */
async function enrichFromExisting(conn, unitName, templateKpis) {
  const [rows] = await conn.query(
    `SELECT name, weight, polarity, unit, monthly_data, monthly_target, pic
     FROM kpis
     WHERE unit_name = ?
       AND COALESCE(unit_type,'') IN ('kck','kc','kcp','kk','pegawai')
     ORDER BY CASE WHEN pic='from-individu-pemimpin' THEN 0 WHEN unit_type<>'pegawai' THEN 1 ELSE 2 END, id`,
    [unitName]
  );
  if (!rows.length) return { kpis: templateKpis, source: 'template-empty', existing: 0 };

  const byName = new Map();
  for (const r of rows) {
    const key = String(r.name || '')
      .trim()
      .toLowerCase()
      .replace(/^-\s*/, '');
    if (!key || byName.has(key)) continue;
    byName.set(key, r);
  }

  let filled = 0;
  const kpis = templateKpis.map((t) => {
    const hit =
      byName.get(t.name.toLowerCase()) ||
      [...byName.entries()].find(([k]) => k.includes(t.name.toLowerCase().slice(0, 20)))?.[1];
    if (!hit) return t;
    const md = parseJson(hit.monthly_data);
    const mt = parseJson(hit.monthly_target);
    const nFilled = MONTHS.filter((m) => md[m] !== undefined && md[m] !== null && md[m] !== '').length;
    if (nFilled > 0) filled += 1;
    return {
      ...t,
      // keep Parameter weight/polarity/unit as source of truth from Excel
      monthly_data: md,
      monthly_target: Object.keys(mt).length ? mt : t.monthly_target,
      filledMonths: nFilled,
    };
  });
  return {
    kpis,
    source: filled > 0 ? 'template+existing-monthly' : 'template-empty',
    existing: rows.length,
    filledKpis: filled,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const dry = args.includes('--dry');
  let payload;
  if (args.includes('--parse')) {
    const xlsx =
      args[args.indexOf('--parse') + 1] && !args[args.indexOf('--parse') + 1].startsWith('-')
        ? args[args.indexOf('--parse') + 1]
        : path.resolve(__dirname, '../../Nilai Kantor Cabang 3.xlsx');
    payload = parseWorkbook(xlsx);
    fs.writeFileSync('/tmp/nilai-kantor-cabang3-payload.json', JSON.stringify(payload));
    console.log('parsed', payload.summary);
  } else {
    const jsonPath = args.find((a) => !a.startsWith('-')) || '/tmp/nilai-kantor-cabang3-payload.json';
    payload = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  }

  const conn = await db.getConnection();
  const report = {
    dry,
    induk: [],
    anak: [],
    skipped: [],
    skorCheck: [],
    summary: {},
  };

  try {
    if (!dry) await conn.beginTransaction();
    const existingMap = await loadExistingUnitNames(conn);
    const codeCache = new Map();

    // 1) Cabkor + Cabang dengan data penuh
    for (const u of payload.kcData) {
      const unitName = resolveUnitName(u.unit_app, existingMap);
      existingMap.set(normKey(unitName), unitName);
      const kpis = u.kpis.filter((k) => k.weight != null);
      const res = await upsertUnitKpis(conn, {
        unitName,
        unitType: u.unit_type,
        kpis,
        picName: u.pic_kpi,
        dry,
        codeCache,
      });
      const st = skorAkhir(
        kpis.map((k) => ({
          ...k,
          weight: k.weight,
          monthly_data: k.monthly_data,
          monthly_target: k.monthly_target,
        }))
      );
      const excelAvg = payload.averageIndex.find(
        (a) => a.kode === u.kode || normKey(a.unit_app) === normKey(unitName)
      );
      const row = {
        ...res,
        kode: u.kode,
        excelUnit: u.unit_excel,
        kpi: kpis.length,
        skorApp: Math.round(st.skor * 100) / 100,
        skorExcel: excelAvg ? Math.round(Number(excelAvg.total) * 100) / 100 : null,
        delta:
          excelAvg != null
            ? Math.round((st.skor - Number(excelAvg.total)) * 100) / 100
            : null,
      };
      report.induk.push(row);
      report.skorCheck.push(row);
    }

    // 2) Capem + KK (+ KCP/KCPS) dari Kode Kantor yang belum diimpor sebagai induk
    const indukKeys = new Set(payload.kcData.map((u) => normKey(resolveUnitName(u.unit_app, existingMap))));
    const anakUnits = payload.units.filter((u) => {
      if (u.is_induk) return false;
      const raw = u.unit_type_raw;
      return raw === 'kcp' || raw === 'kk';
    });

    for (const u of anakUnits) {
      const unitName = resolveUnitName(u.unit_app, existingMap);
      if (indukKeys.has(normKey(unitName))) continue;
      existingMap.set(normKey(unitName), unitName);
      const params = u.syariah ? payload.paramSyar : payload.paramKonv;
      const template = paramToEmptyKpis(params);
      const enriched = await enrichFromExisting(conn, unitName, template);
      // Skip overwrite if still totally empty AND no existing rows — still insert template so unit appears
      const res = await upsertUnitKpis(conn, {
        unitName,
        unitType: u.unit_type,
        kpis: enriched.kpis,
        picName: null,
        dry,
        codeCache,
      });
      report.anak.push({
        ...res,
        kode: u.kode_unit,
        excelUnit: u.unit_excel,
        parent: u.cabang_app,
        source: enriched.source,
        filledKpis: enriched.filledKpis || 0,
        kpi: enriched.kpis.length,
      });
    }

    // 3) Update unit-induk.json mapping anak → induk
    const indukPath = path.resolve(__dirname, '../lib/unit-induk.json');
    const indukMap = {};
    for (const u of payload.units) {
      if (u.is_induk) continue;
      if (!(u.unit_type_raw === 'kcp' || u.unit_type_raw === 'kk')) continue;
      const child = resolveUnitName(u.unit_app, existingMap);
      const parent = resolveUnitName(u.cabang_app, existingMap);
      if (child && parent && normKey(child) !== normKey(parent)) {
        indukMap[child] = parent;
      }
    }
    if (!dry) {
      fs.writeFileSync(indukPath, JSON.stringify(indukMap, null, 0));
    }

    if (!dry) await conn.commit();

    const closeSkor = report.skorCheck.filter((r) => r.delta != null && Math.abs(r.delta) <= 0.05).length;
    report.summary = {
      dry,
      indukImported: report.induk.length,
      anakImported: report.anak.length,
      anakWithMonthly: report.anak.filter((a) => a.filledKpis > 0).length,
      anakTemplateOnly: report.anak.filter((a) => a.source === 'template-empty').length,
      skorWithin005: closeSkor,
      skorTotal: report.skorCheck.filter((r) => r.skorExcel != null).length,
      unitIndukEntries: Object.keys(indukMap).length,
    };
    console.log(JSON.stringify(report.summary, null, 2));
    console.log('\n=== INDUK skor vs Excel (top delta) ===');
    [...report.skorCheck]
      .filter((r) => r.delta != null)
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 15)
      .forEach((r) =>
        console.log(
          `${r.kode}\t${r.unitName}\texcel=${r.skorExcel}\tapp=${r.skorApp}\tdelta=${r.delta}\tkpi=${r.kpi}`
        )
      );
    console.log('\n=== ANAK sample ===');
    report.anak.slice(0, 15).forEach((a) =>
      console.log(
        `${a.kode}\t${a.unitName}\tparent=${a.parent}\tsrc=${a.source}\tfilled=${a.filledKpis}/${a.kpi}`
      )
      );
    fs.writeFileSync('/tmp/apply-nilai-kantor-cabang3-report.json', JSON.stringify(report, null, 2));
    console.log('\nreport → /tmp/apply-nilai-kantor-cabang3-report.json');
  } catch (e) {
    if (!dry) {
      try {
        await conn.rollback();
      } catch {}
    }
    console.error(e);
    process.exitCode = 1;
  } finally {
    conn.release();
    try {
      await db.end?.();
    } catch {}
    process.exit();
  }
}

main();
