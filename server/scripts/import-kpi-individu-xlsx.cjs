/**
 * Import KPI Individu dari template Excel (sama parser FE),
 * lalu sync KPI Unit dari pemimpin.
 *
 * Usage: node scripts/import-kpi-individu-xlsx.cjs <path.xlsx>
 */
const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');
const db = require('../db');
const {
  buildPegawaiIndex,
  matchPegawai,
  sanitizeKpi,
  lastClosedMonthIndexWib,
  trimTrailingZeroMonths,
  createMasterResolver,
  looksLikeFullRupiah,
  currencyMagnitude,
  medianOf,
  rupiahToJutaKpi,
  normalizeJabatan,
  namesSimilar,
} = require('../lib/kpi-individu-import');
const { ensureSchema: ensureMasterSchema, ensureMasterParentRow, groupKeyForName } = require('../lib/kpi-master');
const { syncKpiUnitFromPemimpin } = require('../lib/sync-kpi-unit-from-pemimpin');

function parseKpiJsonFields(k) {
  if (!k) return k;
  const out = { ...k };
  for (const f of ['monthly_data', 'monthly_target', 'monthly_submitted']) {
    if (typeof out[f] === 'string') {
      try {
        out[f] = JSON.parse(out[f]);
      } catch {
        out[f] = {};
      }
    }
  }
  return out;
}

function loadFeParser() {
  const candidates = [
    path.join(process.env.HOME || '', 'public_html/kinerjaberkah/assets/kpi-individu-parser-Npp01.js'),
    path.join(__dirname, '../../public_html/kinerjaberkah/assets/kpi-individu-parser-Npp01.js'),
    path.join(__dirname, '../../../public_html/kinerjaberkah/assets/kpi-individu-parser-Npp01.js'),
    path.join(__dirname, '../../assets/kpi-individu-parser-Npp01.js'),
  ];
  const file = candidates.find((p) => fs.existsSync(p));
  if (!file) throw new Error('kpi-individu-parser-Npp01.js tidak ditemukan');
  const code = fs
    .readFileSync(file, 'utf8')
    .replace(/export\s+function\s+/g, 'function ')
    .replace(/export\s*\{[^}]*\};?/g, '');
  // eslint-disable-next-line no-eval
  eval(code);
  if (typeof parseKpiIndividuWorkbook !== 'function') {
    throw new Error('parseKpiIndividuWorkbook gagal dimuat');
  }
  return { parseKpiIndividuWorkbook, parserFile: file };
}

async function main() {
  const fileArg = process.argv[2];
  if (!fileArg) {
    console.error('Usage: node scripts/import-kpi-individu-xlsx.cjs <file.xlsx>');
    process.exit(1);
  }
  const filePath = path.resolve(fileArg);
  if (!fs.existsSync(filePath)) {
    console.error('File tidak ada:', filePath);
    process.exit(1);
  }

  const { parseKpiIndividuWorkbook, parserFile } = loadFeParser();
  console.log('PARSER', parserFile);
  console.log('FILE', filePath);

  const wb = xlsx.readFile(filePath);
  const parsed = parseKpiIndividuWorkbook(wb, xlsx.utils);
  const entries = parsed.entries || [];
  console.log('ENTRIES', entries.length, 'SKIPPED', parsed.skipped || []);
  if (!entries.length) {
    console.error('Tidak ada blok KPI pegawai');
    process.exit(1);
  }

  await ensureMasterSchema(db);
  const [pegawaiRows] = await db.query('SELECT id, name, npp, jabatan, unit_name FROM pegawai');
  const index = buildPegawaiIndex(pegawaiRows);
  const maxMonthIdx = lastClosedMonthIndexWib();

  const [masterRows] = await db.query('SELECT code, name, perspective, unit, polarity, match_names FROM master_kpis');
  const [masterIds] = await db.query("SELECT id FROM kpis WHERE id LIKE 'KPI-%'");
  const masters = createMasterResolver(masterRows, masterIds.map((r) => r.id));
  const parentIds = new Set(masterIds.map((r) => r.id));
  const reusedCodes = new Map();
  const firstSeen = new Set();
  const touchedCodes = new Set();

  const [peerRows] = await db.query(
    "SELECT kpi_code, unit_name, jabatan, monthly_data, monthly_target, actual, target FROM kpis WHERE unit = 'currency' AND kpi_code IS NOT NULL AND COALESCE(unit_type, '') <> 'master' AND id NOT LIKE 'KPI-%'"
  );
  const peersByCode = new Map();
  for (const row of peerRows) {
    const mag = currencyMagnitude(parseKpiJsonFields(row));
    if (!mag) continue;
    if (!peersByCode.has(row.kpi_code)) peersByCode.set(row.kpi_code, []);
    peersByCode.get(row.kpi_code).push({ owner: `${row.unit_name}||${row.jabatan}`.toLowerCase(), mag });
  }
  const peerMagnitude = (code, owner) =>
    medianOf((peersByCode.get(code) || []).filter((p) => p.owner !== owner).map((p) => p.mag));

  const ready = [];
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const match = matchPegawai(index, entry);
    let kpis = (entry.kpis || [])
      .map((k, idx) => sanitizeKpi(k, idx, maxMonthIdx))
      .filter(Boolean);
    trimTrailingZeroMonths(kpis);
    const weightTotal = Math.round(kpis.reduce((s, k) => s + k.weight, 0) * 100) / 100;
    console.log(
      `\n#${i + 1}`,
      entry.nama,
      entry.npp,
      '| KPI',
      kpis.length,
      '| bobot',
      weightTotal,
      match.pegawai ? `| MATCH ${match.via} → ${match.pegawai.unit_name} / ${match.pegawai.jabatan}` : `| UNMATCHED ${match.reason}`
    );
    kpis.forEach((k) =>
      console.log(
        ' ',
        String(k.weight).padStart(5),
        (k.perspective || '').padEnd(16),
        (k.unit || '').padEnd(12),
        (k.polarity || '').padEnd(12),
        k.name.slice(0, 42),
        '|',
        String(k.target).slice(0, 28)
      )
    );
    if (!match.pegawai) continue;
    if (!kpis.length) continue;
    if (Math.abs(weightTotal - 100) > 0.5) {
      console.warn('  WARNING bobot != 100:', weightTotal);
    }
    const p = match.pegawai;
    const pegawai = {
      id: p.id,
      name: p.name,
      npp: p.npp,
      jabatan: String(p.jabatan || '').trim(),
      unit_name: String(p.unit_name || '').trim(),
    };
    if (!pegawai.jabatan || !pegawai.unit_name) {
      console.warn('  SKIP: pegawai tanpa unit/jabatan');
      continue;
    }
    if (entry.jabatan && normalizeJabatan(entry.jabatan) !== normalizeJabatan(pegawai.jabatan)) {
      console.warn(`  WARN jabatan file "${entry.jabatan}" ≠ pegawai "${pegawai.jabatan}"`);
    }
    if (entry.nama && !namesSimilar(entry.nama, pegawai.name)) {
      console.warn(`  WARN nama file "${entry.nama}" ≠ pegawai "${pegawai.name}"`);
    }

    kpis = kpis.map((k) => {
      const m = masters.resolve(k);
      if (!m) return k;
      if (m.isNew && !firstSeen.has(m.code)) firstSeen.add(m.code);
      else if (!m.isNew) reusedCodes.set(m.code, m);
      const unit = k.unit || m.unit || 'percentage';
      const polarity = k.polarity || m.polarity || 'maximize_a';
      if (polarity && polarity !== m.polarity) m.polarity = polarity;
      if (unit && unit !== m.unit) m.unit = unit;
      return { ...k, name: m.name, unit, polarity, kpi_code: m.code };
    });
    const owner = `${pegawai.unit_name}||${pegawai.jabatan}`.toLowerCase();
    kpis = kpis.map((k) => {
      if (k.unit !== 'currency' || !looksLikeFullRupiah(k, peerMagnitude(k.kpi_code, owner))) return k;
      console.log('  convert Rupiah→Juta:', k.name);
      return { ...k, ...rupiahToJutaKpi(k) };
    });

    ready.push({ pegawai, kpis, weightTotal });
  }

  if (!ready.length) {
    console.error('Tidak ada entry siap disimpan');
    process.exit(1);
  }

  const conn = await db.getConnection();
  let inserted = 0;
  try {
    await conn.beginTransaction();
    const needParent = [...masters.created, ...[...reusedCodes.values()].filter((m) => !parentIds.has(m.code))];
    for (const m of needParent) {
      await ensureMasterParentRow(conn, {
        code: m.code,
        name: m.name,
        perspective: m.perspective,
        unit: m.unit,
        polarity: m.polarity,
        matchNames: [m.name],
        matchKeys: [groupKeyForName(m.name)],
        description: `Master KPI ${m.name} (${m.code})`,
        objective: `Konsolidasi ${m.name}`,
      });
    }
    for (const m of reusedCodes.values()) {
      if (!m.code) continue;
      await conn
        .query('UPDATE master_kpis SET polarity = COALESCE(?, polarity), unit = COALESCE(?, unit) WHERE code = ?', [
          m.polarity || null,
          m.unit || null,
          m.code,
        ])
        .catch(() => null);
      await conn
        .query(
          "UPDATE kpis SET polarity = COALESCE(?, polarity), unit = COALESCE(?, unit) WHERE id = ? AND COALESCE(unit_type,'') = 'master'",
          [m.polarity || null, m.unit || null, m.code]
        )
        .catch(() => null);
    }

    for (const r of ready) {
      const [oldCodes] = await conn.query(
        "SELECT DISTINCT kpi_code FROM kpis WHERE unit_name = ? AND jabatan = ? AND COALESCE(unit_type, '') = 'pegawai' AND kpi_code IS NOT NULL",
        [r.pegawai.unit_name, r.pegawai.jabatan]
      );
      oldCodes.forEach((row) => touchedCodes.add(row.kpi_code));
      await conn.query(
        "DELETE FROM kpis WHERE unit_name = ? AND jabatan = ? AND COALESCE(unit_type, '') = 'pegawai'",
        [r.pegawai.unit_name, r.pegawai.jabatan]
      );
      const values = r.kpis.map((k, i) => {
        if (k.kpi_code) touchedCodes.add(k.kpi_code);
        return [
          `kpi_imp_${Date.now()}_${inserted + i}_${Math.floor(Math.random() * 1e6)}`,
          k.kpi_code || null,
          k.kpi_code || null,
          k.name,
          k.perspective,
          k.unit,
          k.polarity,
          k.target,
          k.actual,
          k.weight,
          r.pegawai.unit_name,
          r.pegawai.jabatan,
          JSON.stringify(k.monthly_data),
          JSON.stringify(k.monthly_target),
          'pegawai',
          'Draft',
          r.pegawai.name,
          k.sort_order,
          'import-xlsx-script',
        ];
      });
      await conn.query(
        'INSERT INTO kpis (id, kpi_code, parent_kpi_id, name, perspective, unit, polarity, target, actual, weight, unit_name, jabatan, monthly_data, monthly_target, unit_type, status, pic, sort_order, created_by) VALUES ?',
        [values]
      );
      inserted += values.length;
      console.log('SAVED', r.pegawai.name, values.length, 'KPI, bobot', r.weightTotal);
    }
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }

  console.log('INSERTED', inserted);
  console.log('SYNC_UNIT...');
  const sync = await syncKpiUnitFromPemimpin(db);
  console.log('SYNC_DONE', {
    deleted: sync.deleted,
    deletedUpload: sync.deletedUpload,
    inserted: sync.inserted,
    unitCount: sync.unitCount,
  });

  for (const r of ready) {
    const [check] = await db.query(
      `SELECT name, perspective, unit, weight, target, polarity FROM kpis
       WHERE COALESCE(unit_type,'')='pegawai' AND unit_name=? AND jabatan=?
       ORDER BY sort_order`,
      [r.pegawai.unit_name, r.pegawai.jabatan]
    );
    const sum = check.reduce((s, x) => s + (parseFloat(x.weight) || 0), 0);
    console.log('\nVERIFY_INDIVIDU', r.pegawai.unit_name, r.pegawai.jabatan, 'n=', check.length, 'bobot=', Math.round(sum * 100) / 100);
    check.forEach((x) =>
      console.log(
        ' ',
        x.weight,
        (x.perspective || '').padEnd(16),
        (x.unit || '').padEnd(12),
        String(x.name).slice(0, 40),
        '|',
        String(x.target).slice(0, 24)
      )
    );

    const [unit] = await db.query(
      `SELECT name, perspective, unit, weight, target FROM kpis
       WHERE pic='from-individu-pemimpin' AND unit_name=? AND jabatan=?
       ORDER BY sort_order`,
      [r.pegawai.unit_name, r.pegawai.jabatan]
    );
    const usum = unit.reduce((s, x) => s + (parseFloat(x.weight) || 0), 0);
    console.log('VERIFY_UNIT', 'n=', unit.length, 'bobot=', Math.round(usum * 100) / 100);
  }

  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
