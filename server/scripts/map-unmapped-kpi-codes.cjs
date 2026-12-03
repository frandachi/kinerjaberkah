#!/usr/bin/env node
/**
 * Mapping kpi_code untuk baris yang belum ber-kode + rapikan duplikat
 * (satu konsep nama = satu kode). Tidak regenerate ulang katalog penuh.
 *
 * Usage:
 *   node scripts/map-unmapped-kpi-codes.cjs [--dry]
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const db = require('../db');
const {
  groupKeyForName,
  normalizePerspectiveKey,
  stripNameSymbols,
  ensureMasterParentRow,
  ensureSchema,
  aggregateMasterFromChildren,
} = require('../lib/kpi-master');

const DRY = process.argv.includes('--dry');

/** Alias groupKey → canonical groupKey (rapikan ejaan / slash) */
const ALIAS_KEYS = {
  'dpk syariah (dblm)': 'dpk syariah/dblm',
  'pembiayaan syariah (dblm)': 'pembiayaan syariah/dblm',
  'employee integrity indeks': 'employee integrity index',
  'biaya atk bbc, listrik, air dan bbm, konsumsi dan pertemuan rapat':
    'efisiensi biaya atk, bbc, listrik, air, bbm, konsumsi dan pertemuan rapat',
  'o/s kredit kol.1 yang direalisasikan selama <1 tahun':
    'o/s kredit kol.1 yang direalisasikan selama <1 tahun',
  'o/s kredit kol. 1 yang direalisasikan selama <1 tahun':
    'o/s kredit kol.1 yang direalisasikan selama <1 tahun',
};

/** Kode kanonik bila satu nama sempat punya beberapa kode */
const PREFERRED_CODE = {
  'laba bersih': 'KPI-FIN-01',
  'penyelesaian tindak lanjut temuan sesuai komitmen': 'KPI-IBP-18',
  'realisasi program kerja rbb divisi sesuai timeline': 'KPI-IBP-01',
  'penyelesaian temuan audit eksternal': 'KPI-IBP-180',
};

const PERSPECTIVE_PREFIX = {
  financial: 'FIN',
  customer: 'CUS',
  internal_process: 'IBP',
  learning_growth: 'LNG',
};

function canonKey(name) {
  let key = groupKeyForName(name);
  if (!key) return '';
  if (ALIAS_KEYS[key]) key = ALIAS_KEYS[key];
  return key;
}

function codeNum(code) {
  const m = String(code || '').match(/^KPI-([A-Z]+)-(\d+)$/i);
  return m ? { prefix: m[1].toUpperCase(), n: parseInt(m[2], 10) } : null;
}

function pickPreferred(codes, key) {
  if (PREFERRED_CODE[key] && codes.includes(PREFERRED_CODE[key])) return PREFERRED_CODE[key];
  // Prefer reserved FIN-01, else lowest number within most common prefix
  const parsed = codes.map((c) => ({ c, ...codeNum(c) })).filter((x) => x.n != null);
  if (!parsed.length) return codes.sort()[0];
  parsed.sort((a, b) => {
    if (a.c === 'KPI-FIN-01') return -1;
    if (b.c === 'KPI-FIN-01') return 1;
    if (a.prefix !== b.prefix) return a.prefix.localeCompare(b.prefix);
    return a.n - b.n;
  });
  return parsed[0].c;
}

async function nextCode(prefix, used) {
  let n = prefix === 'FIN' ? 2 : 1;
  let code;
  do {
    code = `KPI-${prefix}-${String(n).padStart(2, '0')}`;
    n += 1;
  } while (used.has(code));
  used.add(code);
  return code;
}

async function main() {
  await ensureSchema(db);
  console.log('Mode:', DRY ? 'DRY-RUN' : 'WRITE');

  const [coded] = await db.query(
    `SELECT name, kpi_code, perspective, unit, polarity, COUNT(*) AS n
     FROM kpis
     WHERE COALESCE(unit_type,'') <> 'master'
       AND kpi_code IS NOT NULL AND TRIM(kpi_code) <> ''
     GROUP BY name, kpi_code, perspective, unit, polarity`
  );
  const [masters] = await db.query(`SELECT code, name, perspective, unit, polarity, match_keys FROM master_kpis`);
  const [unmapped] = await db.query(
    `SELECT id, name, perspective, unit, polarity
     FROM kpis
     WHERE COALESCE(unit_type,'') <> 'master'
       AND (kpi_code IS NULL OR TRIM(kpi_code) = '')`
  );

  /** key -> Set(codes) */
  const keyCodes = new Map();
  /** key -> meta sample */
  const keyMeta = new Map();
  const usedCodes = new Set(masters.map((m) => m.code));

  function addKeyCode(key, code, meta) {
    if (!key || !code) return;
    if (!keyCodes.has(key)) keyCodes.set(key, new Set());
    keyCodes.get(key).add(code);
    if (!keyMeta.has(key) && meta) keyMeta.set(key, meta);
    usedCodes.add(code);
  }

  for (const m of masters) {
    const key = canonKey(m.name);
    addKeyCode(key, m.code, {
      name: m.name,
      perspective: normalizePerspectiveKey(m.perspective),
      unit: m.unit || 'currency',
      polarity: m.polarity || 'maximize',
    });
    let keys = [];
    try {
      keys = typeof m.match_keys === 'string' ? JSON.parse(m.match_keys || '[]') : m.match_keys || [];
    } catch {
      keys = [];
    }
    for (const k of keys) addKeyCode(canonKey(k) || k, m.code, null);
  }

  for (const r of coded) {
    const key = canonKey(r.name);
    addKeyCode(key, r.kpi_code, {
      name: stripNameSymbols(r.name),
      perspective: normalizePerspectiveKey(r.perspective),
      unit: r.unit || 'currency',
      polarity: r.polarity || 'maximize',
    });
  }

  // Resolve preferred code per key
  const keyToCode = new Map();
  const dupKeys = [];
  for (const [key, set] of keyCodes.entries()) {
    const codes = [...set];
    const preferred = pickPreferred(codes, key);
    keyToCode.set(key, preferred);
    if (codes.length > 1) dupKeys.push({ key, codes, preferred });
  }

  console.log('Keys with multiple codes:', dupKeys.length);
  dupKeys.slice(0, 20).forEach((d) => console.log(`  ${d.key} :: ${d.codes.join(',')} → ${d.preferred}`));

  // Assign codes for unmapped
  let assignExisting = 0;
  let assignNew = 0;
  const newMasters = [];
  const updatesByCode = new Map(); // code -> id[]

  for (const row of unmapped) {
    const key = canonKey(row.name);
    if (!key) continue;
    let code = keyToCode.get(key);
    if (!code) {
      const persp = normalizePerspectiveKey(row.perspective);
      const prefix = PERSPECTIVE_PREFIX[persp] || 'FIN';
      code = await nextCode(prefix, usedCodes);
      keyToCode.set(key, code);
      keyMeta.set(key, {
        name: stripNameSymbols(row.name),
        perspective: persp,
        unit: row.unit || 'currency',
        polarity: row.polarity || 'maximize',
      });
      newMasters.push({ code, key, name: stripNameSymbols(row.name), perspective: persp, unit: row.unit, polarity: row.polarity });
      assignNew += 1;
    } else {
      assignExisting += 1;
    }
    if (!updatesByCode.has(code)) updatesByCode.set(code, []);
    updatesByCode.get(code).push(row.id);
  }

  // Also re-point duplicate-coded rows to preferred
  let dedupRows = 0;
  for (const d of dupKeys) {
    const wrong = d.codes.filter((c) => c !== d.preferred);
    if (!wrong.length) continue;
    const [rows] = await db.query(
      `SELECT id FROM kpis
       WHERE COALESCE(unit_type,'') <> 'master'
         AND kpi_code IN (?)`,
      [wrong]
    );
    // only those whose name maps to this key
    const [named] = await db.query(
      `SELECT id, name FROM kpis
       WHERE COALESCE(unit_type,'') <> 'master'
         AND kpi_code IN (?)`,
      [wrong]
    );
    for (const r of named) {
      if (canonKey(r.name) !== d.key) continue;
      if (!updatesByCode.has(d.preferred)) updatesByCode.set(d.preferred, []);
      updatesByCode.get(d.preferred).push(r.id);
      dedupRows += 1;
    }
  }

  console.log('\nUnmapped rows:', unmapped.length);
  console.log('Will map to existing codes:', assignExisting);
  console.log('Will create new codes:', assignNew, newMasters.slice(0, 30).map((m) => `${m.code}|${m.name}`));
  console.log('Dedup rows to retarget:', dedupRows);
  console.log('Total id updates:', [...updatesByCode.values()].reduce((s, a) => s + a.length, 0));

  if (DRY) {
    console.log('\n(DRY) stop before write');
    process.exit(0);
  }

  // Ensure master rows for preferred + new
  const ensureCodes = new Set([...keyToCode.values()]);
  for (const code of ensureCodes) {
    const key = [...keyToCode.entries()].find(([, c]) => c === code)?.[0];
    const meta = (key && keyMeta.get(key)) || {
      name: code,
      perspective: 'financial',
      unit: 'currency',
      polarity: 'maximize',
    };
    // Prefer master_kpis existing name
    const hit = masters.find((m) => m.code === code);
    await ensureMasterParentRow(db, {
      code,
      name: hit?.name || meta.name,
      perspective: normalizePerspectiveKey(hit?.perspective || meta.perspective),
      unit: hit?.unit || meta.unit || 'currency',
      polarity: hit?.polarity || meta.polarity || 'maximize',
      matchNames: [hit?.name || meta.name],
      matchKeys: key ? [key] : [canonKey(meta.name)],
      description: `Master KPI ${hit?.name || meta.name} (${code})`,
      objective: `Konsolidasi ${hit?.name || meta.name}`,
    });
  }

  // Batch update
  let updated = 0;
  for (const [code, ids] of updatesByCode.entries()) {
    const uniq = [...new Set(ids)];
    for (let i = 0; i < uniq.length; i += 500) {
      const chunk = uniq.slice(i, i + 500);
      const [res] = await db.query(
        `UPDATE kpis SET kpi_code = ?, parent_kpi_id = ? WHERE id IN (?)`,
        [code, code, chunk]
      );
      updated += res.affectedRows || 0;
    }
  }

  // Soft-deactivate duplicate master rows that lost all children (keep row but note)
  // Merge FIN-04 → FIN-01: clear children already done; leave master stub or delete from master_kpis if duplicate name
  for (const d of dupKeys) {
    for (const wrong of d.codes.filter((c) => c !== d.preferred)) {
      // If master_kpis name equals preferred master's name, remove duplicate catalog entry
      const w = masters.find((m) => m.code === wrong);
      const p = masters.find((m) => m.code === d.preferred);
      if (w && p && canonKey(w.name) === canonKey(p.name)) {
        await db.query('DELETE FROM master_kpis WHERE code = ?', [wrong]);
        // Keep kpis master row but unlock naming pointer — point kpi_code to preferred for consistency
        await db.query(
          `UPDATE kpis SET kpi_code = ?, name = CONCAT('[DEPRECATED] ', name), is_locked = 0
           WHERE id = ? AND unit_type = 'master'`,
          [d.preferred, wrong]
        );
      }
    }
  }

  // Re-aggregate touched codes
  const touched = [...updatesByCode.keys()];
  for (const code of touched.slice(0, 200)) {
    try {
      await aggregateMasterFromChildren(db, code);
    } catch (e) {
      console.warn('aggregate fail', code, e.message);
    }
  }

  const [still] = await db.query(
    `SELECT COUNT(*) AS n FROM kpis
     WHERE COALESCE(unit_type,'') <> 'master'
       AND (kpi_code IS NULL OR TRIM(kpi_code) = '')`
  );
  const [multi] = await db.query(
    `SELECT LOWER(TRIM(name)) nk, GROUP_CONCAT(DISTINCT kpi_code ORDER BY kpi_code) codes, COUNT(DISTINCT kpi_code) nc
     FROM kpis
     WHERE COALESCE(unit_type,'') <> 'master' AND kpi_code IS NOT NULL AND TRIM(kpi_code) <> ''
     GROUP BY LOWER(TRIM(name))
     HAVING nc > 1
     ORDER BY nc DESC LIMIT 15`
  );

  console.log('\nUpdated rows:', updated);
  console.log('Still unmapped:', still[0].n);
  console.log('Remaining same-name multi-code:', multi.length);
  multi.forEach((m) => console.log(`  ${m.nk} → ${m.codes}`));
  console.log('New masters:', newMasters.length);
  newMasters.slice(0, 40).forEach((m) => console.log(`  ${m.code}\t${m.name}`));

  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
