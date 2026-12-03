/**
 * Import Realisasi KPI Individu — Unit Usaha Syariah
 * Format: JABATAN | NAMA | NPP | PERSPEKTIF | INDIKATOR | Ukuran | Bobot | Target Tahunan
 *         + Jan..Des (Realisasi, Target) per bulan
 *
 * Usage:
 *   node import-kpi-uus.js "../Realisasi KPI UUS JAN SD JULI 2026 Final.xlsx"
 *   node import-kpi-uus.js "../Realisasi KPI UUS JAN SD JULI 2026 Final.xlsx" --dry-run
 */
const crypto = require('crypto');
const path = require('path');
const XLSX = require('xlsx');

require('dotenv').config({ path: path.join(__dirname, '.env.production'), quiet: true });
require('dotenv').config({ path: path.join(__dirname, '.env'), override: true, quiet: true });
const db = require('./db');

const UNIT_NAME = 'Unit Usaha Syariah';
const UNIT_TYPE = 'unit';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];

const filePath = process.argv[2] || path.join(__dirname, '..', 'Realisasi KPI UUS JAN SD JULI 2026 Final.xlsx');
const dryRun = process.argv.includes('--dry-run');

function buildLockedMonthsFromData(monthlyData) {
  if (!monthlyData || typeof monthlyData !== 'object') return [];
  return MONTHS.filter((m) => {
    const val = monthlyData[m];
    return val !== undefined && val !== null && val !== '' && !(typeof val === 'number' && Number.isNaN(val));
  });
}

function normalizePerspective(perspective) {
  const v = (perspective || '').toString().trim().toLowerCase();
  if (v.includes('financial') || v.includes('finansial')) return 'financial';
  if (v.includes('customer') || v.includes('pelanggan')) return 'customer';
  if (v.includes('internal') || v.includes('bisnis') || v.includes('proses')) return 'internal_process';
  if (v.includes('learning') || v.includes('growth') || v.includes('people')) return 'learning_growth';
  return 'financial';
}

function normalizeUnit(raw) {
  const v = (raw || '').toString().trim().toLowerCase();
  if (v.includes('juta') || v.includes('rupiah')) return 'Juta Rupiah';
  if (v.includes('persen') || v === '%' || v.includes('percent')) return 'Percent %';
  if (v.includes('indeks') || v.includes('skor')) return 'Indeks';
  if (v.includes('jumlah') || v.includes('angka') || v.includes('bilangan')) return 'Bilangan';
  return raw ? String(raw).trim() : 'Bilangan';
}

function inferPolarity(name) {
  const n = (name || '').toLowerCase();
  if (n.includes('npl') || n.includes('npf') || n.includes('cost of fund') || n.includes('beban')) {
    return 'minimize';
  }
  return 'maximize';
}

function roundNum(n) {
  if (n == null || Number.isNaN(n)) return null;
  return Math.round(n * 100) / 100;
}

function parseNumericValue(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number') {
    if (Number.isNaN(raw)) return null;
    return roundNum(raw);
  }
  let text = String(raw).trim();
  if (!text || text === '-' || text.toLowerCase() === 'n/a') return null;
  const neg = /^\(.*\)$/.test(text);
  text = text.replace(/[()]/g, '').replace(/%/g, '').replace(/\s/g, '').replace(/,/g, '');
  const num = parseFloat(text);
  if (Number.isNaN(num)) return null;
  return roundNum(neg ? -num : num);
}

function parseWeight(raw) {
  if (raw === null || raw === undefined || raw === '') return 0;
  if (typeof raw === 'number') {
    if (Number.isNaN(raw)) return 0;
    // Excel sering menyimpan 15% sebagai 0.15
    return roundNum(Math.abs(raw) <= 1.5 ? raw * 100 : raw) || 0;
  }
  const n = parseNumericValue(raw);
  if (n == null) return 0;
  return roundNum(Math.abs(n) <= 1.5 ? n * 100 : n) || 0;
}

function cleanName(name) {
  return String(name || '').replace(/\s+/g, ' ').trim();
}

function clipName(name, max = 255) {
  const s = cleanName(name);
  if (s.length <= max) return s;
  return s.slice(0, max - 1).trimEnd() + '…';
}

function normalizeNpp(npp) {
  return String(npp || '')
    .trim()
    .replace(/^CEK MPP-/i, '');
}

function normalizeJabatanExcel(j) {
  let s = cleanName(j);
  s = s.replace(/^Spesialis\b/i, 'Specialist');
  s = s.replace(/^Pemimpin Divisi$/i, 'Pemimpin Unit Usaha Syariah');
  return s;
}

function isJunkKpiName(name) {
  const n = String(name || '').trim().toLowerCase();
  if (!n) return true;
  if (n.startsWith(':')) return true;
  if (n.includes('diisi sesuai') || n.includes('diisi dengan') || n.includes('format excell') || n.includes('format excel')) {
    return true;
  }
  return false;
}

function isPertumbuhanPembiayaanName(name) {
  return /pertumbuhan\s*o\s*\/\s*s\s*pembiayaan/i.test(String(name || ''));
}

function isNplGrossName(name) {
  return /\bnpl\b/i.test(String(name || '')) && /gross/i.test(String(name || ''));
}

function scalePercentIfFraction(val, unit, kpiName = '') {
  if (val == null) return val;
  // Rasio pertumbuhan Excel tetap desimal (0.67), jangan ×100 jadi 67.16
  if (isPertumbuhanPembiayaanName(kpiName)) return val;
  const u = String(unit || '').toLowerCase();
  if (!(u.includes('percent') || u.includes('%') || u.includes('persen'))) return val;
  // NPL Gross: 0.37 artinya 0.37% (bukan fraksi 37%). Hanya ×100 jika Excel fraction ≤0.05.
  if (isNplGrossName(kpiName)) {
    if (Math.abs(val) > 0 && Math.abs(val) <= 0.05) return roundNum(val * 100);
    return val;
  }
  if (Math.abs(val) > 0 && Math.abs(val) <= 1.5) return roundNum(val * 100);
  return val;
}

function parseUusExcel(absPath) {
  const wb = XLSX.readFile(absPath, { cellDates: false });
  const sheetName = wb.SheetNames[0];
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: null, raw: true });

  let curJabatan = '';
  let curNama = '';
  let curNpp = '';
  let curPerspective = '';
  const groups = new Map();

  for (let i = 4; i < rows.length; i++) {
    const row = rows[i];
    if (!row || !row.some((c) => c !== null && c !== '')) continue;

    if (row[0]) {
      curJabatan = cleanName(row[0]);
      curNama = row[1] != null ? cleanName(row[1]) : curNama;
      curNpp = row[2] != null ? normalizeNpp(row[2]) : curNpp;
    }
    if (row[3]) curPerspective = String(row[3]).trim();

    const name = cleanName(row[4]);
    if (!name || !curNpp || isJunkKpiName(name)) continue;

    const unit = normalizeUnit(row[5]);
    const weight = parseWeight(row[6]);
    let annualTarget = parseNumericValue(row[7]);
    annualTarget = scalePercentIfFraction(annualTarget, unit, name);
    const keepDecimal = isPertumbuhanPembiayaanName(name);
    if (keepDecimal && annualTarget != null && Math.abs(annualTarget) > 1.5) {
      annualTarget = roundNum(annualTarget / 100);
    }

    const monthly_data = {};
    const monthly_target = {};
    for (let mi = 0; mi < 12; mi++) {
      const base = 8 + mi * 2;
      let real = parseNumericValue(row[base]);
      let tgt = parseNumericValue(row[base + 1]);
      // Target bulanan % di file ini kadang fraksi (0.47), realisasi sudah persen (36.5)
      // Kecuali Pertumbuhan O/S Pembiayaan: Excel desimal (0.67) untuk R dan T.
      tgt = scalePercentIfFraction(tgt, unit, name);
      if (keepDecimal && real != null && Math.abs(real) > 1.5) real = roundNum(real / 100);
      if (keepDecimal && tgt != null && Math.abs(tgt) > 1.5) tgt = roundNum(tgt / 100);
      const month = MONTHS[mi];
      if (real !== null) monthly_data[month] = real;
      if (tgt !== null) monthly_target[month] = tgt;
    }

    if (!groups.has(curNpp)) {
      groups.set(curNpp, {
        excelJabatan: normalizeJabatanExcel(curJabatan),
        nama: curNama,
        npp: curNpp,
        kpis: [],
      });
    }
    groups.get(curNpp).kpis.push({
      name,
      perspective: normalizePerspective(curPerspective),
      unit,
      weight,
      target: annualTarget ?? 0,
      polarity: inferPolarity(name),
      monthly_data,
      monthly_target,
    });
  }

  return { sheetName, groups: [...groups.values()] };
}

async function resolvePegawai(npp, nama) {
  const nppNorm = normalizeNpp(npp);
  const [byNpp] = await db.query(
    `SELECT name, jabatan, npp, unit_name FROM pegawai
     WHERE REPLACE(REPLACE(npp, 'CEK MPP-', ''), ' ', '') = ?
     ORDER BY (unit_name = ?) DESC, name
     LIMIT 5`,
    [nppNorm, UNIT_NAME]
  );
  if (byNpp.length) {
    const inUnit = byNpp.filter((p) => String(p.unit_name || '').toLowerCase().includes('usaha syariah'));
    if (inUnit.length) {
      const byName = inUnit.find((p) => String(p.name).toLowerCase() === String(nama || '').toLowerCase());
      return { ...(byName || inUnit[0]), _forceUus: false };
    }
    // NPP ketemu di unit lain — tetap pakai identitas orang, tapi KPI ditulis ke UUS
    const byName = byNpp.find((p) => String(p.name).toLowerCase() === String(nama || '').toLowerCase());
    return { ...(byName || byNpp[0]), _forceUus: true };
  }

  const [byName] = await db.query(
    `SELECT name, jabatan, npp, unit_name FROM pegawai
     WHERE unit_name = ? AND LOWER(TRIM(name)) = LOWER(?)
     LIMIT 1`,
    [UNIT_NAME, nama]
  );
  if (byName[0]) return { ...byName[0], _forceUus: false };

  const [byUser] = await db.query(
    `SELECT name, jabatan, npp, unit_name FROM users
     WHERE unit_name = ? AND (
       REPLACE(REPLACE(COALESCE(npp,''), 'CEK MPP-', ''), ' ', '') = ?
       OR LOWER(TRIM(name)) = LOWER(?)
     )
     LIMIT 1`,
    [UNIT_NAME, nppNorm, nama]
  );
  return byUser[0] ? { ...byUser[0], _forceUus: false } : null;
}

async function syncJabatan(peg, jabatan) {
  if (!peg || !jabatan) return;
  const needUnit = peg._forceUus || String(peg.unit_name || '') !== UNIT_NAME;
  const needJab = String(peg.jabatan || '').trim() !== jabatan;
  if (!needUnit && !needJab) return;
  await db.query(`UPDATE pegawai SET jabatan = ?, unit_name = ? WHERE npp = ?`, [jabatan, UNIT_NAME, peg.npp]);
  await db.query(`UPDATE users SET jabatan = ?, unit_name = ? WHERE npp = ?`, [jabatan, UNIT_NAME, peg.npp]);
  peg.jabatan = jabatan;
  peg.unit_name = UNIT_NAME;
}

async function importForJabatan(jabatan, kpis) {
  const [deleted] = await db.query('DELETE FROM kpis WHERE jabatan = ? AND unit_name = ?', [jabatan, UNIT_NAME]);

  const insertValues = kpis.map((kpi, index) => {
    const lockedMonths = buildLockedMonthsFromData(kpi.monthly_data);
    const lastReal = MONTHS.map((m) => kpi.monthly_data[m]).filter((v) => v != null).pop();
    const fullName = cleanName(kpi.name);
    const shortName = clipName(fullName, 255);
    return [
      `kpi_${Date.now()}_${index}_${crypto.randomBytes(4).toString('hex')}`,
      shortName,
      kpi.perspective,
      kpi.unit,
      kpi.polarity,
      kpi.target,
      lastReal ?? 0,
      kpi.weight,
      UNIT_NAME,
      clipName(jabatan, 255),
      null,
      null,
      JSON.stringify(kpi.monthly_data || {}),
      JSON.stringify(kpi.monthly_target || {}),
      UNIT_TYPE,
      null,
      'Draft',
      fullName.length > 255 ? fullName : null,
      null,
      null,
      index,
      0,
      JSON.stringify(lockedMonths),
    ];
  });

  await db.query(
    `INSERT INTO kpis (
      id, name, perspective, unit, polarity, target, actual, weight,
      unit_name, jabatan, strategy_id, manual_indeks, monthly_data, monthly_target,
      unit_type, parent_kpi_id, status, description, formula, objective, sort_order, is_locked,
      monthly_data_locked
    ) VALUES ?`,
    [insertValues]
  );

  return { deleted: deleted.affectedRows, inserted: insertValues.length };
}

async function main() {
  const abs = path.resolve(filePath);
  const parsed = parseUusExcel(abs);

  console.log(`File: ${path.basename(abs)}`);
  console.log(`Sheet: ${parsed.sheetName}`);
  console.log(`Grup (by NPP): ${parsed.groups.length}`);
  console.log(`Unit target: ${UNIT_NAME} (${UNIT_TYPE})`);
  if (dryRun) console.log('*** DRY RUN — tidak menulis DB ***\n');
  else {
    const [cleared] = await db.query('DELETE FROM kpis WHERE unit_name = ?', [UNIT_NAME]);
    console.log(`Clear KPI lama unit ${UNIT_NAME}: ${cleared.affectedRows} baris\n`);
  }

  // Resolve pegawai dulu, lalu uniquify jabatan bila bentrok + KPI berbeda
  const resolved = [];
  for (const group of parsed.groups) {
    const peg = await resolvePegawai(group.npp, group.nama);
    resolved.push({ group, peg });
  }

  const byJabatan = new Map();
  for (const item of resolved) {
    if (!item.peg) continue;
    // Jabatan KPI mengikuti Excel (per peran di UUS), bukan jabatan lama di cabang lain
    const base = String(item.group.excelJabatan || item.peg.jabatan || '').trim();
    item.baseJabatan = base;
    if (!byJabatan.has(base)) byJabatan.set(base, []);
    byJabatan.get(base).push(item);
  }

  const jabatanFor = new Map(); // npp -> final jabatan
  for (const [base, items] of byJabatan.entries()) {
    if (items.length === 1) {
      jabatanFor.set(items[0].group.npp, base);
      continue;
    }
    // Satu jabatan Excel dipakai banyak orang → scorecard per pegawai
    // (realisasi / indikator bisa berbeda per individu)
    for (const it of items) {
      const person = it.peg.name || it.group.nama;
      jabatanFor.set(it.group.npp, `${base} (${person})`);
    }
  }

  let totalDeleted = 0;
  let totalInserted = 0;
  let skipped = 0;
  const importedJabatan = new Set();

  for (const { group, peg } of resolved) {
    const bobot = group.kpis.reduce((s, k) => s + (k.weight || 0), 0);
    console.log(`\n===== ${group.excelJabatan} | ${group.nama} | ${group.npp} =====`);
    console.log(`KPI: ${group.kpis.length}, bobot: ${bobot}%`);

    if (!peg) {
      console.error(`  ✗ Pegawai/user tidak ditemukan (NPP/nama)`);
      skipped += 1;
      continue;
    }

    const finalJabatan = jabatanFor.get(group.npp) || peg.jabatan;
    console.log(`  → DB: ${peg.name} | ${peg.jabatan} → KPI jabatan: ${finalJabatan}`);

    if (importedJabatan.has(finalJabatan)) {
      console.log(`  ↷ Lewati insert (jabatan ${finalJabatan} sudah diimpor)`);
      continue;
    }

    group.kpis.forEach((k, i) => {
      const months = Object.keys(k.monthly_data).join(',');
      console.log(
        `  ${i + 1}. [${k.perspective}] ${k.name} | ${k.unit} | w=${k.weight} | tgt=${k.target} | realisasi: ${months || '-'}`
      );
    });

    if (dryRun) {
      importedJabatan.add(finalJabatan);
      continue;
    }

    await syncJabatan(peg, finalJabatan);
    const result = await importForJabatan(finalJabatan, group.kpis);
    importedJabatan.add(finalJabatan);
    totalDeleted += result.deleted;
    totalInserted += result.inserted;
    console.log(`  ✓ hapus ${result.deleted}, insert ${result.inserted}`);
  }

  console.log(`\n===== TOTAL =====`);
  console.log(`Deleted: ${totalDeleted}, Inserted: ${totalInserted}, Skipped (no pegawai): ${skipped}`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
