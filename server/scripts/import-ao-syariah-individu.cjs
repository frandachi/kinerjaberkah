#!/usr/bin/env node
/**
 * Import KPI Individu dari "AO Syariah.xlsx" ke semua pegawai berjabatan
 * Account Officer di unit kantor khusus Syariah (unit_name LIKE '%syariah%').
 *
 * Meniru alur POST /kpis/import-individu (server/routes/kpis.js):
 *   - 1 blok jabatan Excel → expand ke semua pasangan (unit_name, jabatan) yang cocok
 *   - Master KPI resolve by name (1 konsep = 1 kode), polaritas & satuan dari Master
 *   - Hapus KPI pegawai lama pada pasangan tsb, lalu insert baru (replace)
 *   - Agregasi master dari anak setelah insert
 *
 * Pemakaian:
 *   node scripts/import-ao-syariah-individu.cjs --dry-run   # preview saja
 *   node scripts/import-ao-syariah-individu.cjs --apply     # tulis ke DB
 */
const path = require('path');
const fs = require('fs');

const APPLY = process.argv.includes('--apply');
const DRY_RUN = !APPLY;
const fileArg = (process.argv.find((a) => a.startsWith('--file=')) || '').split('=')[1];
const jabArg = (process.argv.find((a) => a.startsWith('--jabatan=')) || '').split('=')[1];
const XLSX_PATH = fileArg ? path.resolve(__dirname, '../..', fileArg) : path.resolve(__dirname, '../../AO Syariah.xlsx');
const SCOPE_LIKE = '%syariah%';
const FILE_JABATAN = jabArg || 'Account Officer';

const root = path.resolve(__dirname, '..');
const XLSX = require(path.join(root, 'node_modules', 'xlsx'));
const {
  normSpace,
  normalizeJabatan,
  jabatanMatches,
  sanitizeKpi,
  lastClosedMonthIndexWib,
  trimTrailingZeroMonths,
  looksLikeFullRupiah,
  currencyMagnitude,
  medianOf,
  rupiahToJutaKpi,
  createMasterResolver,
} = require(path.join(root, 'lib', 'kpi-individu-import'));
const {
  ensureMasterParentRow,
  aggregateMasterFromChildren,
} = require(path.join(root, 'lib', 'kpi-master'));
const db = require(path.join(root, 'db'));

/** Parser sederhana khusus file ini (layout template KPI Individu 2026). */
function parseWorkbook(filePath) {
  const wb = XLSX.readFile(filePath);
  const entries = [];
  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws || !ws['!ref']) continue;
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true, blankrows: true });

    // Cari baris header (kolom JABATAN + INDIKATOR KINERJA)
    let hIdx = -1;
    for (let i = 0; i < rows.length; i++) {
      const cells = (rows[i] || []).map((c) => String(c || '').trim().toUpperCase());
      const hasJab = cells.some((c) => c === 'JABATAN');
      const hasInd = cells.some((c) => c.startsWith('INDIKATOR KINERJA'));
      if (hasJab && hasInd) { hIdx = i; break; }
    }
    if (hIdx < 0) continue;

    const header = rows[hIdx] || [];
    const sub = rows[hIdx + 1] || [];
    const colOf = (re) => header.findIndex((c) => re.test(String(c || '').trim().toUpperCase()));
    const cJab = colOf(/^JABATAN$/);
    const cPersp = colOf(/^PERSPEKTIF/);
    const cName = colOf(/^INDIKATOR KINERJA/);
    const cUkuran = colOf(/^UKURAN$/);
    const cBobot = colOf(/^BOBOT$/);
    const cPol = colOf(/^POLARITAS/);
    const cTarget = colOf(/^TARGET TAHUNAN/);

    // Kolom bulanan: pasangan (Realisasi, Target) per bulan Jan..Des
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
    const monthCols = {};
    header.forEach((c, idx) => {
      const label = String(c || '').trim();
      const m = MONTHS.find((mm) => mm.toLowerCase() === label.toLowerCase());
      if (m) {
        const subLabel = String(sub[idx] || '').trim().toLowerCase();
        monthCols[m] = monthCols[m] || {};
        if (subLabel.startsWith('real')) monthCols[m].real = idx;
        else if (subLabel.startsWith('targ')) monthCols[m].target = idx;
      }
    });

    const text = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    const parseNumber = (raw) => {
      if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
      const s = text(raw);
      if (!s) return null;
      const m = s.match(/-?\d[\d.,]*/);
      if (!m) return null;
      let tok = m[0];
      if (tok.includes(',') && tok.includes('.')) {
        const dec = tok.lastIndexOf(',') > tok.lastIndexOf('.') ? ',' : '.';
        tok = tok.split(dec === ',' ? '.' : ',').join('').replace(',', '.');
      } else if (tok.includes(',')) tok = tok.replace(',', '.');
      const n = parseFloat(tok);
      return Number.isFinite(n) ? n : null;
    };

    const unitOf = (v) => {
      const s = text(v).toLowerCase();
      if (!s) return 'percentage';
      if (/%|persen|percent/.test(s)) return 'percentage';
      if (/\brp\b|rupiah|juta|miliar|milyar/.test(s)) return 'currency';
      if (/indeks|index|skor|score|composit|survei|survey/.test(s)) return 'score';
      return 'number';
    };
    const valueFor = (raw, unit, kpiName = '') => {
      let n = parseNumber(raw);
      if (n == null) return null;
      if (unit === 'percentage' && Math.abs(n) <= 1) n *= 100; // Excel fraction → persen
      return Math.round(n * 10000) / 10000;
    };

    const polarityOf = (raw) => {
      const p = text(raw).toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
      if (/maximi[sz]e\s*c/.test(p)) return 'maximize_c';
      if (/maximi[sz]e\s*b/.test(p)) return 'maximize_b';
      if (/maximi[sz]e\s*a/.test(p)) return 'maximize_a';
      if (/maximi[sz]e/.test(p)) return 'maximize_a';
      if (/minimi[sz]e\s*d/.test(p)) return 'minimize_d';
      if (/minimi[sz]e\s*c/.test(p)) return 'minimize_c';
      if (/minimi[sz]e\s*b/.test(p)) return 'minimize_b';
      if (/minimi[sz]e\s*a/.test(p)) return 'minimize_a';
      if (/faster/.test(p)) return 'faster';
      return '';
    };

    const perspectiveOf = (v) => {
      const p = text(v).toLowerCase();
      if (p.includes('finan') || p.includes('keuangan')) return 'financial';
      if (p.includes('custom') || p.includes('cistom') || p.includes('pelanggan') || p.includes('nasabah')) return 'customer';
      if (p.includes('internal') || p.includes('proses') || p.includes('process') || p.includes('bisnis')) return 'internal_process';
      if (p.includes('learning') || p.includes('growth') || p.includes('pembelajaran') || p.includes('people')) return 'learning_growth';
      return '';
    };

    let cur = null;
    let persp = '';
    for (let i = hIdx + 2; i < rows.length; i++) {
      const row = rows[i] || [];
      if (row.every((v) => text(v) === '')) { cur = null; persp = ''; continue; }
      const name = text(row[cName]);
      const perspCell = cPersp >= 0 ? text(row[cPersp]) : '';
      const jabatan = cJab >= 0 ? text(row[cJab]) : '';
      const p = perspectiveOf(perspCell);
      if (p) persp = p;
      if (jabatan && (!cur || jabatan !== cur.jabatan)) {
        cur = { key: entries.length, sheet: sheetName, jabatan, first: i + 1, raw: [] };
        entries.push(cur);
      }
      if (!cur) continue;
      if (!name || /^\(key performance/i.test(name)) continue;

      const ukuran = cUkuran >= 0 ? row[cUkuran] : '';
      const bobot = cBobot >= 0 ? row[cBobot] : '';
      const target = cTarget >= 0 ? row[cTarget] : '';
      const unit = unitOf(ukuran);
      const monthly_data = {};
      const monthly_target = {};
      for (const m of MONTHS) {
        const slot = monthCols[m] || {};
        if (slot.real !== undefined) { const v = valueFor(row[slot.real], unit, name); if (v != null) monthly_data[m] = v; }
        if (slot.target !== undefined) { const v = valueFor(row[slot.target], unit, name); if (v != null) monthly_target[m] = v; }
      }
      const hasValue = text(ukuran) || text(bobot) || text(target) || Object.keys(monthly_data).length || Object.keys(monthly_target).length;
      if (!hasValue) continue;

      cur.raw.push({
        name,
        perspective: persp || 'financial',
        unit,
        polarity: polarityOf(cPol >= 0 ? row[cPol] : ''),
        weight: parseNumber(bobot) || 0,
        target: typeof target === 'number' ? (valueFor(target, unit, name) ?? '') : text(target),
        monthly_data,
        monthly_target,
      });
      cur.last = i + 1;
    }
  }
  return entries.filter((e) => e.raw.length > 0);
}

async function main() {
  if (!fs.existsSync(XLSX_PATH)) {
    console.error('File tidak ditemukan:', XLSX_PATH);
    process.exit(1);
  }
  const entries = parseWorkbook(XLSX_PATH);
  console.log(`[parse] blok jabatan: ${entries.length}`);
  for (const e of entries) {
    console.log(`  - "${e.jabatan}" (${e.raw.length} KPI, sheet ${e.sheet} baris ${e.first}-${e.last})`);
    e.raw.forEach((k) => console.log(`      · ${k.name} | ${k.perspective} | ${k.unit} | ${k.polarity} | bobot ${k.weight} | target ${JSON.stringify(k.target)}`));
  }

  const [pegawaiRows] = await db.query(
    "SELECT id, name, npp, jabatan, unit_name, status FROM pegawai WHERE COALESCE(status,'aktif') IN ('aktif','active','')"
  );

  // Expand blok → pasangan (unit, jabatan) di unit syariah saja
  const maxMonthIdx = lastClosedMonthIndexWib();
  const expanded = [];
  const seenPair = new Map();
  for (const entry of entries) {
    const fileJab = normSpace(entry.jabatan) || FILE_JABATAN;
    const hits = pegawaiRows.filter((row) =>
      jabatanMatches(fileJab, row.jabatan)
      && String(row.unit_name || '').toLowerCase().includes('syariah')
    );
    const byPair = new Map();
    for (const row of hits) {
      const unitName = normSpace(row.unit_name);
      const jab = normSpace(row.jabatan);
      if (!unitName || !jab) continue;
      const key = `${unitName.toLowerCase()}|${jab.toLowerCase()}`;
      if (!byPair.has(key)) byPair.set(key, row);
    }
    const pairs = [...byPair.values()];
    if (!pairs.length) {
      expanded.push({ entry, match: null, reason: `Tidak ada pegawai AO di unit syariah untuk jabatan "${fileJab}"` });
      continue;
    }
    for (const p of pairs) {
      const pairKey = `${p.unit_name.toLowerCase()}|${p.jabatan.toLowerCase()}`;
      if (seenPair.has(pairKey)) continue;
      seenPair.set(pairKey, true);
      expanded.push({ entry: { ...entry, jabatan: p.jabatan, unit_name: p.unit_name }, match: p });
    }
  }
  console.log(`[expand] pasangan unit+jabatan unik: ${expanded.filter((x) => x.match).length}`);

  const results = expanded.map((item, i) => {
    const kpis = (item.entry.raw || [])
      .map((k, idx) => sanitizeKpi(k, idx, maxMonthIdx))
      .filter(Boolean);
    const base = {
      key: i,
      jabatan: item.entry.jabatan,
      unit_name: item.entry.unit_name,
      fileJabatan: normSpace(item.entry.jabatan),
      kpiCount: kpis.length,
      weightTotal: Math.round(kpis.reduce((s, k) => s + k.weight, 0) * 100) / 100,
      warnings: [],
      kpis,
    };
    if (!kpis.length) return { ...base, status: 'invalid', message: 'Tidak ada baris KPI' };
    if (!item.match) return { ...base, status: 'unmatched', message: item.reason };
    const p = item.match;
    return {
      ...base,
      pegawai: { id: p.id, name: p.name, npp: p.npp, jabatan: normSpace(p.jabatan), unit_name: normSpace(p.unit_name) },
      status: 'ready',
    };
  });

  const ready = results.filter((r) => r.status === 'ready');
  for (const r of ready) {
    const [ex] = await db.query(
      "SELECT COUNT(*) AS n FROM kpis WHERE unit_name = ? AND jabatan = ? AND COALESCE(unit_type, '') = 'pegawai'",
      [r.unit_name, r.jabatan]
    );
    r.existingCount = Number(ex[0]?.n) || 0;
    if (r.existingCount) r.warnings.push(`Menimpa ${r.existingCount} KPI yang sudah ada`);
    if (Math.abs(r.weightTotal - 100) > 0.5) r.warnings.push(`Total bobot ${r.weightTotal}`);
  }

  // Resolve master (polaritas & satuan dari Master)
  const [masterRows] = await db.query('SELECT code, name, perspective, unit, polarity, match_names FROM master_kpis');
  const [masterIds] = await db.query("SELECT id FROM kpis WHERE id LIKE 'KPI-%'");
  const masters = createMasterResolver(masterRows, masterIds.map((row) => row.id));
  const parentIds = new Set(masterIds.map((row) => row.id));
  const reusedCodes = new Map();
  const firstSeen = new Set();

  const [peerRows] = await db.query(
    "SELECT kpi_code, unit_name, jabatan, monthly_data, monthly_target, actual, target FROM kpis WHERE unit = 'currency' AND kpi_code IS NOT NULL AND COALESCE(unit_type, '') <> 'master' AND id NOT LIKE 'KPI-%'"
  );
  const peersByCode = new Map();
  for (const row of peerRows) {
    const mag = currencyMagnitude(row);
    if (!mag) continue;
    if (!peersByCode.has(row.kpi_code)) peersByCode.set(row.kpi_code, []);
    peersByCode.get(row.kpi_code).push({ owner: `${row.unit_name}||${row.jabatan}`.toLowerCase(), mag });
  }
  const peerMagnitude = (code, owner) =>
    medianOf((peersByCode.get(code) || []).filter((p) => p.owner !== owner).map((p) => p.mag));

  for (const r of ready) {
    r.masterNew = 0;
    r.masterReused = 0;
    r.kpis = r.kpis.map((k) => {
      const m = masters.resolve(k);
      if (!m) return k;
      if (m.isNew && !firstSeen.has(m.code)) { firstSeen.add(m.code); r.masterNew += 1; }
      else { r.masterReused += 1; if (!m.isNew) reusedCodes.set(m.code, m); }
      // Satuan & polaritas selalu dari Master KPI
      const unit = m.unit || k.unit || 'percentage';
      const polarity = m.polarity || k.polarity || 'maximize_a';
      return { ...k, name: m.name, unit, polarity, kpi_code: m.code };
    });
    const converted = [];
    const owner = `${r.unit_name}||${r.jabatan}`.toLowerCase();
    r.kpis = r.kpis.map((k) => {
      if (k.unit !== 'currency' || !looksLikeFullRupiah(k, peerMagnitude(k.kpi_code, owner))) return k;
      converted.push(k.name);
      return { ...k, ...rupiahToJutaKpi(k) };
    });
    if (converted.length) r.warnings.push(`Rupiah penuh → Juta Rupiah: ${converted.join('; ')}`);
  }

  console.log(`\n[plan] ${DRY_RUN ? 'DRY-RUN (preview)' : 'APPLY (tulis DB)'}`);
  console.log(`pasangan siap: ${ready.length}, KPI total: ${ready.reduce((s, r) => s + r.kpiCount, 0)}`);
  console.log(`master baru: ${masters.created.length}, master dipakai: ${reusedCodes.size}`);
  if (masters.created.length) {
    console.log('master baru:', masters.created.map((m) => `${m.code} ${m.name}`).join(' | '));
  }
  for (const r of ready.slice(0, 60)) {
    console.log(`\n== ${r.unit_name} || ${r.jabatan} (lama: ${r.existingCount} KPI)`);
    r.kpis.forEach((k) => console.log(`   · ${k.kpi_code} | ${k.name} | ${k.perspective} | ${k.unit} | ${k.polarity} | bobot ${k.weight}`));
    r.warnings.forEach((w) => console.log(`   ! ${w}`));
  }

  if (!DRY_RUN && ready.length) {
    const conn = await db.getConnection();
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
          matchKeys: [],
          description: `Master KPI ${m.name} (${m.code}) — akumulasi seluruh unit/jabatan`,
          objective: `Konsolidasi ${m.name}`,
        });
      }
      let inserted = 0;
      const touchedCodes = new Set();
      for (const r of ready) {
        const [oldCodes] = await conn.query(
          "SELECT DISTINCT kpi_code FROM kpis WHERE unit_name = ? AND jabatan = ? AND COALESCE(unit_type, '') = 'pegawai' AND kpi_code IS NOT NULL",
          [r.unit_name, r.jabatan]
        );
        oldCodes.forEach((row) => touchedCodes.add(row.kpi_code));
        await conn.query(
          "DELETE FROM kpis WHERE unit_name = ? AND jabatan = ? AND COALESCE(unit_type, '') = 'pegawai'",
          [r.unit_name, r.jabatan]
        );
        const values = r.kpis.map((k, i) => {
          if (k.kpi_code) touchedCodes.add(k.kpi_code);
          return [
            `kpi_${Date.now()}_${inserted + i}_${Math.floor(Math.random() * 1e6)}`,
            k.kpi_code || null, k.kpi_code || null,
            k.name, k.perspective, k.unit, k.polarity, k.target, k.actual, k.weight,
            r.unit_name, r.jabatan,
            JSON.stringify(k.monthly_data), JSON.stringify(k.monthly_target),
            'pegawai', 'Draft', r.pegawai.name, k.sort_order, 'import-ao-syariah',
          ];
        });
        if (values.length) {
          await conn.query(
            'INSERT INTO kpis (id, kpi_code, parent_kpi_id, name, perspective, unit, polarity, target, actual, weight, unit_name, jabatan, monthly_data, monthly_target, unit_type, status, pic, sort_order, created_by) VALUES ?',
            [values]
          );
          inserted += values.length;
        }
        r.status = 'saved';
      }
      await conn.commit();
      console.log(`\n[saved] ${inserted} baris KPI pegawai diinsert`);
      conn.release();
      for (const code of touchedCodes) {
        try { await aggregateMasterFromChildren(db, code); } catch (err) {
          console.error('agregasi master gagal', code, err.message);
        }
      }
      console.log(`[aggregate] master di-refresh untuk ${touchedCodes.size} kode`);
    } catch (err) {
      await conn.rollback();
      conn.release();
      throw err;
    }
  }

  const unmatched = results.filter((r) => r.status === 'unmatched');
  if (unmatched.length) {
    console.log('\n[unmatched]');
    unmatched.forEach((r) => console.log('  -', r.jabatan, ':', r.message));
  }
  console.log(`\nSELESAI ${DRY_RUN ? '(dry-run — jalankan lagi dengan --apply untuk menyimpan)' : '(APPLIED)'}`);
  process.exit(0);
}

main().catch((e) => { console.error('FATAL:', e.message); process.exit(1); });
