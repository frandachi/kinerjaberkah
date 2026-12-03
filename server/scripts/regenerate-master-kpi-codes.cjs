#!/usr/bin/env node
/**
 * 1) Normalisasi nama alias + perspektif
 * 2) Regenerate kode master berurutan per perspektif
 * 3) Relink anak + bersihkan master orphan / [DEPRECATED]
 *
 *   node scripts/regenerate-master-kpi-codes.cjs [--dry]
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const db = require('../db');
const {
  ensureSchema,
  groupKeyForName,
  normalizePerspectiveKey,
  canonicalDisplayName,
  ensureMasterParentRow,
  aggregateMasterFromChildren,
  RESERVED_CODES,
} = require('../lib/kpi-master');

const DRY = process.argv.includes('--dry');

const PERSPECTIVE_PREFIX = {
  financial: 'FIN',
  customer: 'CUS',
  internal_process: 'IBP',
  learning_growth: 'LNG',
};

function padCode(n) {
  return String(n).padStart(2, '0');
}

function codeParts(code) {
  const m = String(code || '').match(/^KPI-([A-Z]+)-(\d+)$/i);
  return m ? { prefix: m[1].toUpperCase(), n: parseInt(m[2], 10) } : null;
}

function expectedPrefix(perspective) {
  return PERSPECTIVE_PREFIX[normalizePerspectiveKey(perspective)] || 'FIN';
}

async function main() {
  await ensureSchema(db);
  console.log('Mode:', DRY ? 'DRY-RUN' : 'WRITE');

  const [children] = await db.query(
    `SELECT id, name, perspective, kpi_code, parent_kpi_id, unit, polarity
     FROM kpis WHERE COALESCE(unit_type,'') <> 'master'`
  );

  // 1) Rename alias ejaan + normalisasi perspektif (jangan ubah Laba Bersih → Konsolidasi)
  const renameOps = [];
  const perspOps = [];
  for (const row of children) {
    const canonName = canonicalDisplayName(row.name, { forMaster: false });
    const canonPersp = normalizePerspectiveKey(row.perspective);
    if (canonName && canonName !== row.name) renameOps.push({ id: row.id, from: row.name, to: canonName });
    if (canonPersp && String(row.perspective) !== canonPersp) {
      perspOps.push({ id: row.id, from: row.perspective, to: canonPersp });
    }
  }
  console.log('Rename name ops:', renameOps.length);
  console.log('Normalize perspective ops:', perspOps.length);
  const renameSample = [...new Map(renameOps.map((o) => [`${o.from}=>${o.to}`, o])).values()];
  renameSample.slice(0, 20).forEach((o) => console.log(`  NAME "${o.from}" → "${o.to}"`));

  if (!DRY) {
    for (const o of renameOps) await db.query('UPDATE kpis SET name = ? WHERE id = ?', [o.to, o.id]);
    for (const o of perspOps) await db.query('UPDATE kpis SET perspective = ? WHERE id = ?', [o.to, o.id]);
  }

  // Reload after normalize (or simulate in memory for dry)
  const rows = children.map((r) => {
    const hitN = renameOps.find((o) => o.id === r.id);
    const hitP = perspOps.find((o) => o.id === r.id);
    return {
      ...r,
      name: hitN ? hitN.to : r.name,
      perspective: hitP ? hitP.to : normalizePerspectiveKey(r.perspective),
    };
  });

  // 2) Build concepts by groupKey; perspektif = mayoritas (outlier salah tag digabung)
  /** @type {Map<string, any>} */
  const concepts = new Map();
  for (const r of rows) {
    const key = groupKeyForName(r.name);
    if (!key) continue;
    const persp = normalizePerspectiveKey(r.perspective);
    let c = concepts.get(key);
    if (!c) {
      c = {
        key,
        perspCounts: new Map(),
        names: new Map(),
        codes: new Map(),
        unit: r.unit || 'currency',
        polarity: r.polarity || 'maximize',
        count: 0,
      };
      concepts.set(key, c);
    }
    c.count += 1;
    c.perspCounts.set(persp, (c.perspCounts.get(persp) || 0) + 1);
    c.names.set(r.name, (c.names.get(r.name) || 0) + 1);
    if (r.kpi_code && String(r.kpi_code).trim()) {
      c.codes.set(r.kpi_code, (c.codes.get(r.kpi_code) || 0) + 1);
    }
    if (r.unit) c.unit = r.unit;
    if (r.polarity) c.polarity = r.polarity;
  }
  for (const c of concepts.values()) {
    // Perspektif mayoritas; jika seri, ikuti prefix kode yang paling sering
    const topCode = [...c.codes.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    const codePersp = topCode
      ? Object.entries(PERSPECTIVE_PREFIX).find(([, pref]) => topCode[0].startsWith(`KPI-${pref}-`))?.[0]
      : null;
    c.perspective = [...c.perspCounts.entries()].sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      if (codePersp) {
        if (a[0] === codePersp) return -1;
        if (b[0] === codePersp) return 1;
      }
      return a[0].localeCompare(b[0]);
    })[0][0];
    const reserved = Object.entries(RESERVED_CODES).find(([, v]) => v.groupKey === c.key);
    if (reserved) c.perspective = reserved[1].perspective;
  }

  function pickPreferred(c) {
    const want = expectedPrefix(c.perspective);
    const reserved = Object.entries(RESERVED_CODES).find(([, v]) => v.groupKey === c.key);
    if (reserved) {
      const [code, meta] = reserved;
      if (!meta.perspective || meta.perspective === c.perspective) return code;
    }
    const scored = [...c.codes.entries()]
      .map(([code, n]) => {
        const p = codeParts(code);
        let score = n;
        if (p && p.prefix === want) score += 100000;
        return { code, n, score, p };
      })
      .sort((a, b) => b.score - a.score || a.code.localeCompare(b.code));
    // Only reuse if prefix matches perspective (hindari curi kode lintas perspektif)
    const hit = scored.find((x) => x.p && x.p.prefix === want);
    return hit ? hit.code : null;
  }

  const byPersp = {
    financial: [],
    customer: [],
    internal_process: [],
    learning_growth: [],
  };
  for (const c of concepts.values()) {
    const topName = [...c.names.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const bucket = byPersp[c.perspective] || byPersp.financial;
    bucket.push({
      key: c.key,
      name: canonicalDisplayName(topName, { forMaster: true }),
      perspective: c.perspective,
      unit: c.unit || 'currency',
      polarity: c.polarity || 'maximize',
      preferred: pickPreferred(c),
      matchNames: [...c.names.keys()],
      matchKeys: [c.key],
      count: c.count,
      oldCodes: [...c.codes.keys()],
    });
  }
  for (const list of Object.values(byPersp)) {
    list.sort((a, b) => {
      if (a.key === 'laba bersih') return -1;
      if (b.key === 'laba bersih') return 1;
      return a.name.localeCompare(b.name, 'id');
    });
  }

  const plan = [];
  const used = new Set();

  // Reserved first
  for (const [code, meta] of Object.entries(RESERVED_CODES)) {
    used.add(code);
    const list = byPersp[meta.perspective] || [];
    const idx = list.findIndex((x) => x.key === meta.groupKey);
    if (idx >= 0) {
      const item = list.splice(idx, 1)[0];
      plan.push({ ...item, code });
    }
  }

  // Pre-reserve preferred codes agar tidak “dicuri” nomor berurutan
  for (const [persp, list] of Object.entries(byPersp)) {
    const prefix = PERSPECTIVE_PREFIX[persp] || 'GEN';
    for (const item of list) {
      if (!item.preferred || used.has(item.preferred)) continue;
      const p = codeParts(item.preferred);
      if (p && p.prefix === prefix) used.add(item.preferred);
    }
  }

  // Pass 1: pakai preferred bila masih valid
  const needSequential = [];
  for (const [persp, list] of Object.entries(byPersp)) {
    const prefix = PERSPECTIVE_PREFIX[persp] || 'GEN';
    for (const item of list) {
      let code = null;
      if (item.preferred) {
        const p = codeParts(item.preferred);
        if (p && p.prefix === prefix && used.has(item.preferred)) {
          // preferred sudah di-prereserve untuk item ini, atau reserved
          const takenByOther = plan.some((x) => x.code === item.preferred);
          if (!takenByOther) code = item.preferred;
        }
      }
      if (code) plan.push({ ...item, code });
      else needSequential.push(item);
    }
  }

  // Pass 2: isi sisa dengan nomor berurutan (skip yang sudah used)
  const nextN = { FIN: 2, CUS: 1, IBP: 1, LNG: 1 };
  for (const item of needSequential) {
    const prefix = PERSPECTIVE_PREFIX[item.perspective] || 'GEN';
    let n = nextN[prefix] || 1;
    let code;
    do {
      code = `KPI-${prefix}-${padCode(n)}`;
      n += 1;
    } while (used.has(code));
    nextN[prefix] = n;
    used.add(code);
    plan.push({ ...item, code });
  }

  // Remap map: only old codes that belong to this item and differ
  const oldToNew = new Map();
  for (const p of plan) {
    for (const oc of p.oldCodes || []) {
      if (oc !== p.code) oldToNew.set(oc, p.code);
    }
  }

  console.log('\nPlan masters:', plan.length);
  console.log('Code remaps:', oldToNew.size);
  [...oldToNew.entries()].slice(0, 30).forEach(([a, b]) => console.log(`  ${a} → ${b}`));
  const byPref = {};
  for (const p of plan) {
    byPref[p.perspective] = (byPref[p.perspective] || 0) + 1;
  }
  console.log('Per perspective:', byPref);
  plan.slice(0, 15).forEach((p) => console.log(`  ${p.code}\t${p.perspective}\t${p.name}\t(n=${p.count})`));

  if (DRY) {
    console.log('\n(DRY) stop before write');
    process.exit(0);
  }

  // 3) Remap via temp IDs
  const ts = Date.now().toString(36);
  const tmpOf = new Map();
  let ti = 1;
  for (const p of plan) {
    const tmp = `KPI-TMP-${ts}-${padCode(ti)}`;
    ti += 1;
    tmpOf.set(p.code, tmp);
  }
  const planByKey = new Map(plan.map((p) => [p.key, p]));
  const idsByTmp = new Map();
  const nameByTmp = new Map();
  const perspByTmp = new Map();
  for (const r of rows) {
    const key = groupKeyForName(r.name);
    const p = planByKey.get(key);
    if (!p) continue;
    const tmp = tmpOf.get(p.code);
    if (!idsByTmp.has(tmp)) idsByTmp.set(tmp, []);
    idsByTmp.get(tmp).push(r.id);
    nameByTmp.set(tmp, p.name === RESERVED_CODES['KPI-FIN-01'].name ? 'Laba Bersih' : p.name);
    perspByTmp.set(tmp, p.perspective);
  }

  // Lepas FK parent dulu (parent_kpi_id → kpis.id), pakai kpi_code TMP saja
  for (const [tmp, ids] of idsByTmp.entries()) {
    const name = nameByTmp.get(tmp);
    const persp = perspByTmp.get(tmp);
    for (let i = 0; i < ids.length; i += 400) {
      const chunk = ids.slice(i, i + 400);
      await db.query(
        `UPDATE kpis SET kpi_code = ?, parent_kpi_id = NULL, name = ?, perspective = ? WHERE id IN (?)`,
        [tmp, name, persp, chunk]
      );
    }
  }

  // Hapus master lama (anak sudah parent_kpi_id NULL)
  await db.query('DELETE FROM master_kpis');
  const [oldMasters] = await db.query(`SELECT id FROM kpis WHERE unit_type = 'master'`);
  if (oldMasters.length) {
    const ids = oldMasters.map((r) => r.id);
    for (let i = 0; i < ids.length; i += 200) {
      await db.query(`DELETE FROM kpis WHERE id IN (?)`, [ids.slice(i, i + 200)]);
    }
  }

  for (const p of plan) {
    await ensureMasterParentRow(db, {
      code: p.code,
      name: p.name,
      perspective: p.perspective,
      unit: p.unit || 'currency',
      polarity: p.polarity || 'maximize',
      matchNames: p.matchNames,
      matchKeys: p.matchKeys,
      description: `Master KPI ${p.name} (${p.code}) — akumulasi seluruh unit/jabatan`,
      objective: `Konsolidasi ${p.name}`,
    });
  }

  for (const p of plan) {
    const tmp = tmpOf.get(p.code);
    await db.query(
      `UPDATE kpis SET kpi_code = ?, parent_kpi_id = ? WHERE kpi_code = ?`,
      [p.code, p.code, tmp]
    );
  }

  let aggOk = 0;
  for (const p of plan) {
    try {
      await aggregateMasterFromChildren(db, p.code);
      aggOk += 1;
    } catch (e) {
      console.warn('aggregate fail', p.code, e.message);
    }
  }

  const [mk] = await db.query('SELECT COUNT(*) AS n FROM master_kpis');
  const [still] = await db.query(
    `SELECT COUNT(*) AS n FROM kpis
     WHERE COALESCE(unit_type,'') <> 'master'
       AND (kpi_code IS NULL OR TRIM(kpi_code) = '' OR kpi_code LIKE 'KPI-TMP-%')`
  );
  const [dup] = await db.query(
    `SELECT name, perspective, COUNT(DISTINCT kpi_code) nc,
            GROUP_CONCAT(DISTINCT kpi_code ORDER BY kpi_code) codes
     FROM kpis
     WHERE COALESCE(unit_type,'') <> 'master' AND NULLIF(TRIM(kpi_code),'') IS NOT NULL
     GROUP BY name, perspective
     HAVING nc > 1
     LIMIT 15`
  );

  console.log('\nmaster_kpis:', mk[0].n);
  console.log('aggregated:', aggOk);
  console.log('still null/tmp:', still[0].n);
  console.log('same-name multi-code:', dup.length);
  dup.forEach((d) => console.log(`  ${d.name} [${d.perspective}] → ${d.codes}`));
  console.log('✅ regenerate done');
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
