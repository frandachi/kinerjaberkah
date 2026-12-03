#!/usr/bin/env node
/**
 * Parse Nilai Kantor Cabang 3.xlsx → payload JSON untuk import KPI Unit
 * (Cabkor / Cabang / Capem / KK).
 *
 * Usage:
 *   node scripts/parse-nilai-kantor-cabang3.cjs [path.xlsx] [out.json]
 */
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];

function excelNameToApp(nama) {
  let s = String(nama || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (/^KANTOR KAS\b/i.test(s)) return s.replace(/^KANTOR KAS\b/i, 'Kantor Kas');
  if (/^CAPEM\b/i.test(s)) return s.replace(/^CAPEM\b/i, 'Cabang Pembantu');
  if (/^KCPS\b/i.test(s)) {
    const rest = s.replace(/^KCPS\s+/i, '').replace(/^Syariah\s+/i, '');
    return `Cabang Pembantu Syariah ${rest}`;
  }
  if (/^KCS\b/i.test(s)) {
    const rest = s.replace(/^KCS\s+/i, '').replace(/^Syariah\s+/i, '');
    return `Cabang Syariah ${rest}`;
  }
  if (/^KCP\b/i.test(s)) return `Cabang Pembantu ${s.replace(/^KCP\s+/i, '')}`;
  if (/^KK\b/i.test(s)) return `Kantor Kas ${s.replace(/^KK\s+/i, '')}`;
  if (/^KC\s+Koordinator\b/i.test(s)) return s.replace(/^KC\s+/i, 'Cabang ');
  if (/^KC\s+Utama\b/i.test(s)) return s.replace(/^KC\s+/i, 'Cabang ');
  if (/^KC\b/i.test(s)) return `Cabang ${s.replace(/^KC\s+/i, '')}`;
  // Typo master lama: CabangS Medan → Cabang Syariah Medan
  if (/^CabangS\b/i.test(s)) return s.replace(/^CabangS\b/i, 'Cabang Syariah');
  return s;
}

function classify(nama) {
  const s = String(nama || '').trim();
  if (
    /^KC\s+Koordinator\b/i.test(s) ||
    /^Cabang Koordinator\b/i.test(s) ||
    /^KC\s+Utama\b/i.test(s) ||
    /^Cabang Utama\b/i.test(s)
  ) {
    return 'kck';
  }
  if (/^KCS\b/i.test(s) || /^Cabang Syariah\b/i.test(s)) return 'kc';
  if (/^KCPS\b/i.test(s) || /Pembantu Syariah/i.test(s)) return 'kcp';
  if (/^KCP\b/i.test(s) || /^CAPEM\b/i.test(s) || /^Cabang Pembantu\b/i.test(s)) return 'kcp';
  if (/^KK\b/i.test(s) || /^KANTOR KAS\b/i.test(s) || /^Kantor Kas\b/i.test(s)) return 'kk';
  if (/^KC\b/i.test(s) || /^Cabang\b/i.test(s)) return 'kc';
  return 'other';
}

function isSyariah(nama) {
  return /syariah|\bKCS\b|\bKCPS\b/i.test(String(nama || ''));
}

function mapPolarity(p) {
  const s = String(p || '')
    .trim()
    .toLowerCase();
  if (s.includes('minimize variance') || s.includes('minimize c')) return 'minimize_c';
  if (s.includes('minimize a')) return 'minimize_a';
  if (s.includes('minimize b')) return 'minimize_b';
  if (s.includes('maximize b')) return 'maximize_b';
  if (s.includes('maximize c')) return 'maximize_c';
  if (s.includes('maximize a')) return 'maximize_a';
  if (s.includes('minimize')) return 'minimize_a';
  return 'maximize_a';
}

function mapUnit(satuan, kpiName) {
  // Aset di scorecard unit kantor: Jutaan Rupiah (bukan %)
  if (/^aset$/i.test(String(kpiName || '').trim())) return 'currency';
  const s = String(satuan || '').toLowerCase();
  if (s.includes('juta') || s.includes('rupiah')) return 'currency';
  if (s.includes('indeks') || s.includes('index') || s.includes('skor')) return 'score';
  if (s.includes('%') || s.includes('percent') || s.includes('persen')) return 'percentage';
  return 'percentage';
}

const KPI_NAME_MAP = {
  'Laba Bersih (Konsolidasi)': 'Laba Bersih (Konsolidasi)',
  'Laba Bersih': 'Laba Bersih (Konsolidasi)',
  'Biaya ATK BBC, listrik, Air dan BBM, konsumsi dan pertemuan rapat':
    'Efisiensi Biaya ATK, BBC, Listrik, Air, BBM, Konsumsi dan Pertemuan Rapat',
  'Efisiensi Biaya ATK, BBC, Listrik, Air, BBM, Konsumsi dan Pertemuan Rapat':
    'Efisiensi Biaya ATK, BBC, Listrik, Air, BBM, Konsumsi dan Pertemuan Rapat',
  'Cost Of Fund': 'Cost of Fund',
  'Cost of Fund': 'Cost of Fund',
  'Pembiayaan Syariah/DBLM': 'Pembiayaan Syariah (DBLM)',
  'Pembiayaan Syariah (DBLM)': 'Pembiayaan Syariah (DBLM)',
  'Dana Pihak Ketiga Syariah/DBLM': 'DPK Syariah (DBLM)',
  'DPK Syariah (DBLM)': 'DPK Syariah (DBLM)',
  'Pertumbuhan O/S Kredit': 'Pertumbuhan O/S Kredit (Konsolidasi)',
  'Pertumbuhan O/S DPK': 'Pertumbuhan O/S DPK (Konsolidasi)',
  'Pertumbuhan O/S Dana Pihak Ketiga (DPK)': 'Pertumbuhan O/S DPK (Konsolidasi)',
  Aset: 'Aset',
  'NPL / NPF Gross': 'NPL Gross (Konsolidasi)',
  'NPL Gross': 'NPL Gross (Konsolidasi)',
  'O/S Kredit Col.1 yang direalisasikan selama <1 Tahun':
    'O/S Kredit Kol.1 yang direalisasikan selama <1 Tahun',
  'O/S Kredit Kol.1 yang direalisasikan selama <1 Tahun':
    'O/S Kredit Kol.1 yang direalisasikan selama <1 Tahun',
  'Penyelesaiaan Temuan Audit External dan Internal Sesuai Komitmen':
    'Penyelesaiaan Temuan Audit External dan Internal Sesuai Komitmen',
  'Culture Implementation Index': 'Culture Implementation Index',
  'Employee Integrity Index': 'Employee Integrity Index',
};

function canonKpiName(name) {
  const n = String(name || '')
    .replace(/\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (KPI_NAME_MAP[n]) return KPI_NAME_MAP[n];
  const hit = Object.keys(KPI_NAME_MAP).find((k) => k.toLowerCase() === n.toLowerCase());
  if (hit) return KPI_NAME_MAP[hit];
  const stripped = n.replace(/\/DBLM/gi, '').trim();
  if (KPI_NAME_MAP[stripped]) return KPI_NAME_MAP[stripped];
  return n;
}

function monthFromHeader(v) {
  if (v == null) return null;
  const m = String(v).match(/^(Jan|Feb|Mar|Apr|May|Mei|Jun|Jul|Aug|Ags|Sep|Okt|Oct|Nov|Des|Dec)/i);
  if (!m) return null;
  const table = {
    jan: 'Jan',
    feb: 'Feb',
    mar: 'Mar',
    apr: 'Apr',
    may: 'Mei',
    mei: 'Mei',
    jun: 'Jun',
    jul: 'Jul',
    aug: 'Ags',
    ags: 'Ags',
    sep: 'Sep',
    okt: 'Okt',
    oct: 'Okt',
    nov: 'Nov',
    des: 'Des',
    dec: 'Des',
  };
  return table[m[1].toLowerCase()] || null;
}

function parseWorkbook(filePath) {
  const wb = XLSX.readFile(filePath, { cellDates: false });

  // Parameter — xlsx drops leading empty col A
  const paramRows = XLSX.utils.sheet_to_json(wb.Sheets.Parameter, { header: 1, defval: null });
  const paramKonv = [];
  const paramSyar = [];
  for (let i = 1; i < paramRows.length; i++) {
    const r = paramRows[i];
    if (!r) continue;
    if (r[0] && r[2] != null && typeof r[2] === 'number') {
      const name = canonKpiName(r[0]);
      paramKonv.push({
        nameRaw: String(r[0]).replace(/\n/g, ' ').trim(),
        name,
        satuan: /^aset$/i.test(name) ? 'Jutaan Rupiah' : r[1],
        unit: mapUnit(r[1], name),
        weight: Number(r[2]),
        polarity: mapPolarity(r[3]),
        polarityRaw: r[3],
      });
    }
    if (r[5] && r[7] != null && typeof r[7] === 'number') {
      const name = canonKpiName(r[5]);
      paramSyar.push({
        nameRaw: String(r[5]).replace(/\n/g, ' ').trim(),
        name,
        satuan: /^aset$/i.test(name) ? 'Jutaan Rupiah' : r[6],
        unit: mapUnit(r[6], name),
        weight: Number(r[7]),
        polarity: mapPolarity(r[8]),
        polarityRaw: r[8],
      });
    }
  }

  // Kode Kantor
  const kodeRows = XLSX.utils.sheet_to_json(wb.Sheets['Kode Kantor'], { header: 1, defval: null });
  const units = [];
  const seen = new Set();
  for (let i = 1; i < kodeRows.length; i++) {
    const r = kodeRows[i];
    if (!r || r[3] == null) continue;
    const kodeCabang = String(r[0] ?? '').trim();
    const cabangExcel = String(r[1] ?? '').trim();
    const kodeUnit = String(r[2] ?? '').trim();
    const unitExcel = String(r[3] ?? '').trim();
    if (!unitExcel) continue;
    const key = `${kodeUnit}|${unitExcel}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const tipe = classify(unitExcel);
    if (tipe === 'other') continue;
    units.push({
      kode_cabang: kodeCabang,
      cabang_excel: cabangExcel,
      cabang_app: excelNameToApp(cabangExcel),
      kode_unit: kodeUnit,
      unit_excel: unitExcel,
      unit_app: excelNameToApp(unitExcel),
      // FE filter KPI Unit Kantor: kck / kc / kcp — KK & Capem masuk bucket kcp
      unit_type: tipe === 'kk' ? 'kcp' : tipe,
      unit_type_raw: tipe,
      syariah: isSyariah(unitExcel) || isSyariah(cabangExcel),
      is_induk: kodeCabang === kodeUnit,
    });
  }

  // Kantor Cabang — realisasi/target
  const kcAoA = XLSX.utils.sheet_to_json(wb.Sheets['Kantor Cabang'], {
    header: 1,
    defval: null,
    raw: true,
  });
  const headerKpis = kcAoA[0] || [];
  const headerMonths = kcAoA[1] || [];
  const kpiBlocks = [];
  for (let c = 10; c < headerKpis.length; c++) {
    if (headerKpis[c] != null && String(headerKpis[c]).trim()) {
      kpiBlocks.push({ nameRaw: String(headerKpis[c]).replace(/\n/g, ' ').trim(), start: c });
    }
  }
  kpiBlocks.forEach((b, i) => {
    b.end = kpiBlocks[i + 1] ? kpiBlocks[i + 1].start : b.start + 24;
    b.name = canonKpiName(b.nameRaw);
  });

  function monthFromCol(c) {
    for (const col of [c, c - 1]) {
      const mk = monthFromHeader(headerMonths[col]);
      if (mk) return mk;
    }
    return null;
  }

  const kcData = [];
  for (let r = 3; r < kcAoA.length; r++) {
    const row = kcAoA[r];
    if (!row || row[1] == null || row[2] == null) continue;
    if (String(row[0]).toLowerCase() === 'no') break;
    const unitExcel = String(row[4] || row[2] || '').trim();
    if (!unitExcel || /^kantor cabang$/i.test(unitExcel)) continue;
    if (row[3] == null && row[4] == null) continue;

    const params = isSyariah(unitExcel) ? paramSyar : paramKonv;
    const kpis = [];
    for (const b of kpiBlocks) {
      if (isSyariah(unitExcel) && /DBLM|Pembiayaan Syariah|DPK Syariah/i.test(b.name)) continue;
      const monthly_data = {};
      const monthly_target = {};
      let filled = 0;
      for (let c = b.start; c < b.end; c += 2) {
        const month = monthFromCol(c);
        if (!month) continue;
        const real = row[c];
        const tgt = row[c + 1];
        if (real !== null && real !== undefined && real !== '' && Number.isFinite(Number(real))) {
          monthly_data[month] = Number(real);
          filled += 1;
        }
        if (tgt !== null && tgt !== undefined && tgt !== '' && Number.isFinite(Number(tgt))) {
          monthly_target[month] = Number(tgt);
        }
      }
      const param = params.find((p) => p.name === b.name) || paramKonv.find((p) => p.name === b.name);
      kpis.push({
        name: b.name,
        nameRaw: b.nameRaw,
        weight: param ? param.weight : null,
        polarity: param ? param.polarity : 'maximize_a',
        unit: param ? param.unit : 'currency',
        monthly_data,
        monthly_target,
        filledMonths: filled,
      });
    }

    const tipe = classify(unitExcel);
    kcData.push({
      row: r + 1,
      kode: String(row[1]).trim(),
      unit_excel: unitExcel,
      unit_app: excelNameToApp(unitExcel),
      unit_type: tipe === 'kck' ? 'kck' : 'kc',
      unit_type_raw: tipe,
      syariah: isSyariah(unitExcel),
      pic_kpi: row[5],
      kpis,
    });
  }

  // Average index (cached skor acuan)
  const avgRows = XLSX.utils.sheet_to_json(wb.Sheets['Average index'], {
    header: 1,
    defval: null,
    raw: true,
  });
  const averageIndex = [];
  for (let i = 3; i < avgRows.length; i++) {
    const r = avgRows[i];
    if (!r || r[1] == null) continue;
    averageIndex.push({
      kode: String(r[1]).trim(),
      nama: r[2],
      unit_app: excelNameToApp(r[2]),
      total: r[29] != null ? Number(r[29]) : null,
      kategori: r[30],
    });
  }

  return {
    source: path.basename(filePath),
    generatedAt: new Date().toISOString(),
    months: MONTHS,
    paramKonv,
    paramSyar,
    units,
    kcData,
    averageIndex,
    summary: {
      units: units.length,
      byType: units.reduce((a, u) => {
        a[u.unit_type_raw] = (a[u.unit_type_raw] || 0) + 1;
        return a;
      }, {}),
      indukWithData: kcData.length,
      paramKonvBobot: paramKonv.reduce((s, p) => s + p.weight, 0),
      paramSyarBobot: paramSyar.reduce((s, p) => s + p.weight, 0),
    },
  };
}

if (require.main === module) {
  const inFile =
    process.argv[2] ||
    path.resolve(__dirname, '../../Nilai Kantor Cabang 3.xlsx');
  const outFile = process.argv[3] || path.resolve('/tmp/nilai-kantor-cabang3-payload.json');
  const payload = parseWorkbook(inFile);
  fs.writeFileSync(outFile, JSON.stringify(payload));
  console.log(JSON.stringify(payload.summary, null, 2));
  console.log('wrote', outFile, 'bytes', fs.statSync(outFile).size);
  console.log(
    'sample units',
    payload.units.slice(0, 5).map((u) => `${u.unit_type_raw}:${u.unit_app}`)
  );
  console.log(
    'sample kc',
    payload.kcData.slice(0, 2).map((u) => ({
      unit: u.unit_app,
      kpi: u.kpis.length,
      labaOkt: u.kpis[0]?.monthly_data?.Okt,
      w: u.kpis.map((k) => k.weight),
    }))
  );
}

module.exports = { parseWorkbook, excelNameToApp, classify, canonKpiName };
