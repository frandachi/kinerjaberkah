/**
 * Import KPI Individu untuk pegawai MUTASI (template 2 sheet).
 *
 * Sheet 1 = Scorecard SEBELUM mutasi (periode lama)
 * Sheet 2 = Scorecard SESUDAH mutasi (periode baru)
 *
 * Format kolom (baris header + subheader Realisasi/Target per bulan):
 *   JABATAN | UNIT KERJA | NAMA | NPP | PERSPEKTIF | INDIKATOR | Ukuran | Bobot | Target Tahunan
 *   | Jan Realisasi | Jan Target | Feb Realisasi | Feb Target | ... | Des Realisasi | Des Target
 *
 * Usage:
 *   node import-mutation-kpi-excel.js [path-to-xlsx] [--dry-run] [--force]
 *
 * Contoh:
 *   node import-mutation-kpi-excel.js "../Template KPI Individu-PAK WANDI.xlsx"
 */
const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');

require('dotenv').config({ path: path.join(__dirname, '.env.production'), quiet: true });
require('dotenv').config({ path: path.join(__dirname, '.env'), override: true, quiet: true });
const db = require('./db');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTH_ALIASES = {
  jan: 'Jan', januari: 'Jan',
  feb: 'Feb', februari: 'Feb',
  mar: 'Mar', maret: 'Mar',
  apr: 'Apr', april: 'Apr',
  mei: 'Mei', may: 'Mei',
  jun: 'Jun', juni: 'Jun',
  jul: 'Jul', juli: 'Jul',
  ags: 'Ags', agust: 'Ags', agustus: 'Ags', aug: 'Ags', august: 'Ags',
  sep: 'Sep', sept: 'Sep', september: 'Sep',
  okt: 'Okt', oktober: 'Okt', oct: 'Okt', october: 'Okt',
  nov: 'Nov', november: 'Nov',
  des: 'Des', desember: 'Des', dec: 'Des', december: 'Des',
};

const YEAR = new Date().getFullYear();
const DRY_RUN = process.argv.includes('--dry-run');
const FORCE = process.argv.includes('--force');

function normText(v) {
  return String(v || '').trim().replace(/\s+/g, ' ');
}

function normalizePerspective(raw) {
  const p = String(raw || '').toLowerCase();
  if (p.includes('finan')) return 'financial';
  if (p.includes('custom') || p.includes('pelanggan') || p.includes('nasabah')) return 'customer';
  if (p.includes('internal') || p.includes('process') || p.includes('proses') || p.includes('bisnis')) {
    return 'internal_process';
  }
  if (p.includes('learning') || p.includes('growth') || p.includes('culture') || p.includes('pembelajaran')) {
    return 'learning_growth';
  }
  return 'financial';
}

function normalizeUnit(raw) {
  const u = String(raw || '').toLowerCase();
  if (u.includes('juta') || u.includes('rupiah') || u.includes('rp')) return 'Juta Rupiah';
  if (u.includes('indeks') || u.includes('skor') || u.includes('score')) return 'Indeks';
  if (u.includes('jumlah') || u.includes('bilangan') || u.includes('angka')) return 'Jumlah';
  if (u.includes('%') || u.includes('persen') || u.includes('percent')) return '%';
  return normText(raw) || '%';
}

function isPercentUnit(unit) {
  const u = String(unit || '').toLowerCase();
  return u.includes('%') || u.includes('persen') || u.includes('percent');
}

function isIndexUnit(unit) {
  const u = String(unit || '').toLowerCase();
  return u.includes('indeks') || u.includes('skor') || u.includes('score');
}

function isCurrencyUnit(unit) {
  const u = String(unit || '').toLowerCase();
  return u.includes('juta') || u.includes('rupiah') || u.includes('rp');
}

function parseNumberLoose(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const s = String(raw).trim();
  if (!s) return null;
  // Extract first number from strings like "≥ 90", "10%", "≥ 80% YoY"
  const m = s.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = parseFloat(m[0]);
  return Number.isFinite(n) ? n : null;
}

function convertWeight(raw) {
  const n = parseNumberLoose(raw);
  if (n == null) return 0;
  if (n > 0 && n <= 1) return Math.round(n * 10000) / 100; // 0.1 -> 10
  return n;
}

function convertValue(raw, unit) {
  const n = parseNumberLoose(raw);
  if (n == null) return null;
  // Percent values often stored as fraction (0.1 = 10%, 1 = 100%)
  if (isPercentUnit(unit) && Math.abs(n) <= 1) {
    return Math.round(n * 10000) / 100;
  }
  return n;
}

function inferPolarity(name, unit) {
  const n = String(name || '').toLowerCase();
  if (
    n.includes('npl') ||
    n.includes('bopo') ||
    n.includes('denda') ||
    n.includes('biaya') ||
    n.includes('efisiensi biaya') ||
    n.includes('incident') ||
    n.includes('insiden')
  ) {
    return 'minimize';
  }
  return 'maximize';
}

function monthIndex(key) {
  return MONTHS.indexOf(key);
}

function lastDayOfMonth(year, monthIdx0) {
  return new Date(year, monthIdx0 + 1, 0).getDate();
}

function detectHeaderRow(rows) {
  for (let i = 0; i < Math.min(8, rows.length); i++) {
    const row = rows[i] || [];
    const joined = row.map((c) => String(c || '').toLowerCase()).join('|');
    if (joined.includes('jabatan') && (joined.includes('indikator') || joined.includes('npp'))) {
      return i;
    }
  }
  return -1;
}

function buildMonthColMap(headerRow, subHeaderRow) {
  // Prefer subheader layout: months on header, Realisasi/Target alternating on subheader
  const map = {}; // month -> { realCol, targetCol }
  for (let c = 0; c < headerRow.length; c++) {
    const h = String(headerRow[c] || '').trim().toLowerCase();
    const month = MONTH_ALIASES[h] || MONTH_ALIASES[h.replace(/\./g, '')];
    if (!month) continue;
    const subR = String(subHeaderRow?.[c] || '').toLowerCase();
    const subT = String(subHeaderRow?.[c + 1] || '').toLowerCase();
    if (subR.includes('realisasi') || subT.includes('target')) {
      map[month] = { realCol: c, targetCol: c + 1 };
    } else {
      // Fallback: assume Realisasi at c, Target at c+1
      map[month] = { realCol: c, targetCol: c + 1 };
    }
  }
  return map;
}

function defaultMonthColMap() {
  // Standard layout after Target Tahunan (col 8): Jan R=9 T=10 ... Des R=31 T=32
  const map = {};
  MONTHS.forEach((m, i) => {
    map[m] = { realCol: 9 + i * 2, targetCol: 10 + i * 2 };
  });
  return map;
}

function parseSheet(ws, sheetLabel) {
  const rows = xlsx.utils.sheet_to_json(ws, { header: 1, defval: '' });
  if (!rows.length) return { meta: null, kpis: [], monthMap: {} };

  const headerIdx = detectHeaderRow(rows);
  let dataStart;
  let monthMap;

  if (headerIdx >= 0) {
    const headerRow = rows[headerIdx];
    const subHeaderRow = rows[headerIdx + 1] || [];
    monthMap = buildMonthColMap(headerRow, subHeaderRow);
    if (!Object.keys(monthMap).length) monthMap = defaultMonthColMap();
    // If next row looks like subheader (contains Realisasi), skip it
    const nextJoined = (rows[headerIdx + 1] || []).map((c) => String(c || '').toLowerCase()).join('|');
    dataStart = nextJoined.includes('realisasi') ? headerIdx + 2 : headerIdx + 1;
  } else {
    // Sheet without header (like sheet 2 of Pak Wandi template) — use default layout
    monthMap = defaultMonthColMap();
    dataStart = 0;
    // Skip title-only rows
    while (dataStart < rows.length) {
      const r = rows[dataStart] || [];
      const hasKpi = normText(r[5]) || normText(r[2]) || normText(r[3]);
      const looksTitle = String(r[0] || '').toLowerCase().includes('pengisian');
      if (looksTitle || (!hasKpi && !normText(r[5]))) {
        dataStart += 1;
        continue;
      }
      break;
    }
  }

  let jabatan = '';
  let unitName = '';
  let nama = '';
  let npp = '';
  let perspektif = '';
  const kpis = [];

  for (let i = dataStart; i < rows.length; i++) {
    const r = rows[i] || [];
    const kpiName = normText(r[5]);
    if (!kpiName) continue;
    if (/^kolom\s/i.test(kpiName) || kpiName.startsWith(':') || /key performance/i.test(kpiName)) {
      continue;
    }

    if (normText(r[0])) jabatan = normText(r[0]);
    if (normText(r[1])) unitName = normText(r[1]);
    if (normText(r[2])) nama = normText(r[2]);
    if (normText(r[3])) npp = normText(r[3]);
    if (normText(r[4])) perspektif = normalizePerspective(r[4]);

    const unit = normalizeUnit(r[6]);
    const weight = convertWeight(r[7]);
    const yearlyTargetRaw = r[8];
    let yearlyTarget = convertValue(yearlyTargetRaw, unit);
    if (yearlyTarget == null) yearlyTarget = parseNumberLoose(yearlyTargetRaw) ?? 0;

    const monthly_data = {};
    const monthly_target = {};
    for (const [month, cols] of Object.entries(monthMap)) {
      const rv = convertValue(r[cols.realCol], unit);
      const tv = convertValue(r[cols.targetCol], unit);
      if (rv != null) monthly_data[month] = String(rv);
      if (tv != null) monthly_target[month] = String(tv);
    }

    // Actual = average of filled realisasi months (simple)
    const realVals = Object.values(monthly_data).map(Number).filter((n) => Number.isFinite(n));
    const actual = realVals.length ? realVals.reduce((a, b) => a + b, 0) / realVals.length : 0;

    kpis.push({
      name: kpiName,
      perspective: perspektif || 'financial',
      unit,
      weight,
      target: yearlyTarget,
      actual,
      polarity: inferPolarity(kpiName, unit),
      monthly_data,
      monthly_target,
      jabatan,
      unit_name: unitName,
      sort_order: kpis.length + 1,
    });
  }

  const monthsWithData = new Set();
  for (const k of kpis) {
    Object.keys(k.monthly_data).forEach((m) => monthsWithData.add(m));
    Object.keys(k.monthly_target).forEach((m) => monthsWithData.add(m));
  }
  const monthKeys = MONTHS.filter((m) => monthsWithData.has(m));

  return {
    meta: {
      sheet: sheetLabel,
      jabatan,
      unit_name: unitName,
      nama,
      npp,
      month_keys: monthKeys,
    },
    kpis,
    monthMap,
  };
}

function inferPeriods(oldMonths, newMonths) {
  const oldIdx = oldMonths.map(monthIndex).filter((i) => i >= 0);
  const newIdx = newMonths.map(monthIndex).filter((i) => i >= 0);

  let oldEndIdx = oldIdx.length ? Math.max(...oldIdx) : 4; // default Mei
  let newStartIdx = newIdx.length ? Math.min(...newIdx) : oldEndIdx + 1;

  // If overlapping, prefer new start = old end + 1
  if (newStartIdx <= oldEndIdx) newStartIdx = oldEndIdx + 1;

  const old_period_start = `${YEAR}-01-01`;
  const old_period_end = `${YEAR}-${String(oldEndIdx + 1).padStart(2, '0')}-${String(lastDayOfMonth(YEAR, oldEndIdx)).padStart(2, '0')}`;
  const new_period_start = `${YEAR}-${String(newStartIdx + 1).padStart(2, '0')}-01`;
  const new_period_end = `${YEAR}-12-31`;
  const effective_date = new_period_start;

  return { old_period_start, old_period_end, new_period_start, new_period_end, effective_date };
}

async function findPegawai(npp, nama) {
  if (npp) {
    const [byNpp] = await db.query('SELECT * FROM pegawai WHERE npp = ? LIMIT 1', [npp]);
    if (byNpp.length) return byNpp[0];
  }
  if (nama) {
    const [byName] = await db.query('SELECT * FROM pegawai WHERE LOWER(name) = LOWER(?) LIMIT 1', [nama]);
    if (byName.length) return byName[0];
  }
  return null;
}

async function insertKpis(connection, kpis, { unit_name, jabatan, locked }) {
  const ids = [];
  for (const kpi of kpis) {
    const id = `kpi_${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    // tiny delay uniqueness
    await new Promise((r) => setTimeout(r, 2));
    const uniq = `kpi_${Date.now()}_${Math.floor(Math.random() * 1e7)}`;
    await connection.query(
      `INSERT INTO kpis (
        id, name, perspective, unit, polarity, target, actual, weight,
        unit_name, jabatan, monthly_data, monthly_target, unit_type,
        status, is_locked, sort_order, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pegawai', 'Approved', ?, ?, NOW())`,
      [
        uniq,
        kpi.name,
        kpi.perspective,
        kpi.unit,
        kpi.polarity,
        String(kpi.target ?? ''),
        kpi.actual || 0,
        kpi.weight || 0,
        unit_name,
        jabatan,
        JSON.stringify(kpi.monthly_data || {}),
        JSON.stringify(kpi.monthly_target || {}),
        locked ? 1 : 0,
        kpi.sort_order || 0,
      ]
    );
    ids.push(uniq);
  }
  return ids;
}

async function main() {
  const fileArg = process.argv.slice(2).find((a) => !a.startsWith('--'));
  const filePath = path.resolve(fileArg || path.join(__dirname, '..', 'Template KPI Individu-PAK WANDI.xlsx'));

  if (!fs.existsSync(filePath)) {
    console.error('File tidak ditemukan:', filePath);
    process.exit(1);
  }

  console.log('=== Import KPI Mutasi (2 Sheet) ===');
  console.log('File:', filePath);
  console.log('Mode:', DRY_RUN ? 'DRY-RUN' : 'WRITE');

  const wb = xlsx.readFile(filePath);
  if (wb.SheetNames.length < 2) {
    console.error('Template harus punya minimal 2 sheet (sebelum & sesudah mutasi). Sheets:', wb.SheetNames);
    process.exit(1);
  }

  const sheet1Name = wb.SheetNames[0];
  const sheet2Name = wb.SheetNames[1];
  const oldParsed = parseSheet(wb.Sheets[sheet1Name], sheet1Name);
  const newParsed = parseSheet(wb.Sheets[sheet2Name], sheet2Name);

  console.log('\n--- Sheet 1 (SEBELUM mutasi) ---');
  console.log(oldParsed.meta);
  console.log('KPI count:', oldParsed.kpis.length);
  console.log('Sample:', oldParsed.kpis.slice(0, 3).map((k) => k.name));

  console.log('\n--- Sheet 2 (SESUDAH mutasi) ---');
  console.log(newParsed.meta);
  console.log('KPI count:', newParsed.kpis.length);
  console.log('Sample:', newParsed.kpis.slice(0, 3).map((k) => k.name));

  if (!oldParsed.kpis.length || !newParsed.kpis.length) {
    console.error('Gagal: salah satu sheet tidak punya KPI.');
    process.exit(1);
  }

  const npp = oldParsed.meta.npp || newParsed.meta.npp;
  const nama = oldParsed.meta.nama || newParsed.meta.nama;
  const old_unit_name = oldParsed.meta.unit_name;
  const old_jabatan = oldParsed.meta.jabatan;
  const new_unit_name = newParsed.meta.unit_name;
  const new_jabatan = newParsed.meta.jabatan;

  if (!old_unit_name || !old_jabatan || !new_unit_name || !new_jabatan) {
    console.error('Gagal: unit/jabatan lama atau baru kosong.');
    process.exit(1);
  }

  const periods = inferPeriods(oldParsed.meta.month_keys, newParsed.meta.month_keys);
  console.log('\n--- Periode mutasi (inferred) ---');
  console.log(periods);

  const pegawai = await findPegawai(npp, nama);
  if (!pegawai) {
    console.error(`Pegawai tidak ditemukan (NPP=${npp}, Nama=${nama}). Tambahkan dulu ke master pegawai.`);
    process.exit(1);
  }
  console.log('\nPegawai match:', {
    id: pegawai.id,
    name: pegawai.name,
    npp: pegawai.npp,
    jabatan: pegawai.jabatan,
    unit_name: pegawai.unit_name,
  });

  // Cek mutasi aktif existing
  const [existingMut] = await db.query(
    "SELECT id, status FROM mutation_history WHERE pegawai_id = ? AND status = 'active'",
    [pegawai.id]
  );
  if (existingMut.length && !FORCE) {
    console.error(`Sudah ada mutasi aktif (id=${existingMut[0].id}). Jalankan ulang dengan --force untuk replace.`);
    process.exit(1);
  }

  if (DRY_RUN) {
    console.log('\nDRY-RUN selesai. Tidak ada perubahan DB.');
    process.exit(0);
  }

  const connection = await db.getConnection();
  await connection.beginTransaction();

  try {
    // Nonaktifkan mutasi lama jika --force
    if (existingMut.length) {
      await connection.query(
        "UPDATE mutation_history SET status = 'completed' WHERE pegawai_id = ? AND status = 'active'",
        [pegawai.id]
      );
      console.log(`Mutasi aktif lama di-set completed: ${existingMut.length}`);
    }

    // Hapus KPI lama di unit ASAL yang mungkin sudah ada (re-import)
    const [delOld] = await connection.query(
      "DELETE FROM kpis WHERE unit_name = ? AND jabatan = ? AND COALESCE(unit_type,'') = 'pegawai'",
      [old_unit_name, old_jabatan]
    );
    console.log(`KPI unit asal dibersihkan: ${delOld.affectedRows}`);

    // Hapus KPI di unit BARU (termasuk yang salah tempat: KPI Corporate Secretary di Keuangan)
    const [delNew] = await connection.query(
      "DELETE FROM kpis WHERE unit_name = ? AND jabatan = ? AND COALESCE(unit_type,'') = 'pegawai'",
      [new_unit_name, new_jabatan]
    );
    console.log(`KPI unit baru dibersihkan: ${delNew.affectedRows}`);

    // Juga bersihkan KPI yang salah di jabatan pegawai saat ini jika berbeda penulisan
    if (pegawai.jabatan !== new_jabatan || pegawai.unit_name !== new_unit_name) {
      const [delCur] = await connection.query(
        "DELETE FROM kpis WHERE unit_name = ? AND jabatan = ? AND COALESCE(unit_type,'') = 'pegawai'",
        [pegawai.unit_name, pegawai.jabatan]
      );
      console.log(`KPI posisi pegawai saat ini dibersihkan: ${delCur.affectedRows}`);
    }

    console.log('\nInsert KPI periode LAMA...');
    const oldIds = await insertKpis(connection, oldParsed.kpis, {
      unit_name: old_unit_name,
      jabatan: old_jabatan,
      locked: true,
    });
    console.log(`  → ${oldIds.length} KPI lama (locked)`);

    console.log('Insert KPI periode BARU...');
    const newIds = await insertKpis(connection, newParsed.kpis, {
      unit_name: new_unit_name,
      jabatan: new_jabatan,
      locked: false,
    });
    console.log(`  → ${newIds.length} KPI baru`);

    await connection.query(
      `INSERT INTO mutation_history (
        pegawai_id, npp, employee_name,
        old_unit_name, old_jabatan, old_unit_type,
        new_unit_name, new_jabatan, new_unit_type,
        effective_date,
        old_period_start, old_period_end,
        new_period_start, new_period_end,
        old_kpi_ids, new_kpi_ids,
        mutation_type, reason, notes,
        created_by, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        pegawai.id,
        pegawai.npp || npp,
        pegawai.name || nama,
        old_unit_name,
        old_jabatan,
        'divisi',
        new_unit_name,
        new_jabatan,
        'divisi',
        periods.effective_date,
        periods.old_period_start,
        periods.old_period_end,
        periods.new_period_start,
        periods.new_period_end,
        JSON.stringify(oldIds),
        JSON.stringify(newIds),
        'Mutasi',
        'Import dari template Excel 2 sheet',
        `Scorecard 1 (${oldParsed.meta.month_keys.join('-')}): ${old_unit_name}; Scorecard 2 (${newParsed.meta.month_keys.join('-')}): ${new_unit_name}`,
        'import-mutation-kpi-excel',
      ]
    );

    await connection.query(
      'UPDATE pegawai SET unit_name = ?, jabatan = ? WHERE id = ?',
      [new_unit_name, new_jabatan, pegawai.id]
    );
    await connection.query(
      'UPDATE users SET unit_name = ?, jabatan = ? WHERE pegawai_id = ?',
      [new_unit_name, new_jabatan, pegawai.id]
    );

    await connection.commit();
    console.log('\n✅ Import mutasi berhasil!');
    console.log({
      pegawai_id: pegawai.id,
      employee: pegawai.name,
      old: `${old_jabatan} @ ${old_unit_name} (${oldIds.length} KPI)`,
      new: `${new_jabatan} @ ${new_unit_name} (${newIds.length} KPI)`,
      periods,
    });
    console.log('\nUser ini sekarang punya 2 scorecard (Periode lama & Periode baru) di KPI Individu.');
  } catch (err) {
    await connection.rollback();
    console.error('Gagal import, rollback:', err.message);
    process.exit(1);
  } finally {
    connection.release();
    process.exit(0);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
