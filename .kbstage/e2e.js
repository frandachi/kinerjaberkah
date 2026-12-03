require('dotenv').config({ path: __dirname + '/.env', quiet: true });
const db = require('./db');
const jwt = require('jsonwebtoken');
const API = 'https://pasiongov.com/kinerjaberkah/api';
const NAME = 'ZZTEST Katalog Target ' + Date.now();
const ids = ['zztest_cat_a_' + Date.now(), 'zztest_cat_b_' + Date.now()];

async function call(token, method, path, body) {
  const r = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: body ? JSON.stringify(body) : undefined,
  });
  let j = null;
  try { j = await r.json(); } catch {}
  return { status: r.status, body: j };
}

(async () => {
  const [[sa]] = await db.query("SELECT id, username FROM users WHERE role='superadmin' ORDER BY id LIMIT 1");
  const saTok = jwt.sign({ id: sa.id, username: sa.username, role: 'superadmin' }, process.env.JWT_SECRET, { expiresIn: '5m' });
  const userTok = jwt.sign({ id: sa.id, username: sa.username, role: 'user', jabatan: 'ZZ Jabatan A', unit_name: 'ZZ Unit A' }, process.env.JWT_SECRET, { expiresIn: '5m' });
  const mt = JSON.stringify({ Jan: '11', Feb: '22' });
  for (const [i, id] of ids.entries()) {
    await db.query(
      "INSERT INTO kpis (id,name,perspective,unit,polarity,target,actual,weight,unit_name,jabatan,unit_type,status,monthly_target,monthly_data) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      [id, NAME, 'Customer', 'percentage', 'maximize', i ? '60' : '50', 0, 5, i ? 'ZZ Unit B' : 'ZZ Unit A', i ? 'ZZ Jabatan B' : 'ZZ Jabatan A', 'pegawai', 'Draft', mt, '{}']
    );
  }
  const targets = async () => (await db.query('SELECT target, monthly_target FROM kpis WHERE id IN (?) ORDER BY id', [ids]))[0].map((r) => [r.target, typeof r.monthly_target === 'string' ? r.monthly_target : JSON.stringify(r.monthly_target)]);
  const cat = async () => {
    const r = await call(saTok, 'GET', '/kpis/catalog?search=' + encodeURIComponent(NAME));
    const g = (r.body || [])[0] || {};
    return { id: g.id, target: g.target, variants: g.target_variants, n: g.instance_count };
  };
  const put = (tok, id, target) => call(tok, 'PUT', '/kpis/' + id, { name: NAME, perspective: 'Customer', unit: '%', polarity: 'maximize', weight: 5, target, _catalog: true });

  try {
    const c1 = await cat();
    console.log('1 catalog varied      ', JSON.stringify(c1));
    let r = await put(userTok, c1.id, '70');
    console.log('2 user target 70      ', r.status, r.body && r.body._catalog_updated, JSON.stringify(await targets()));
    r = await put(saTok, c1.id, 'abc');
    console.log('3 admin target abc    ', r.status, r.body && r.body.message);
    r = await put(saTok, c1.id, '');
    console.log('4 admin target empty  ', r.status, r.body && r.body._catalog_updated, JSON.stringify(await targets()));
    r = await put(saTok, c1.id, '75');
    console.log('5 admin target 75     ', r.status, r.body && r.body._catalog_updated, JSON.stringify(r.body && r.body._catalog_fields), JSON.stringify(await targets()));
    console.log('6 catalog uniform     ', JSON.stringify(await cat()));
    r = await put(saTok, c1.id, '75');
    console.log('7 admin same 75       ', r.status, r.body && r.body._catalog_updated);
  } finally {
    const [d] = await db.query('DELETE FROM kpis WHERE id IN (?)', [ids]);
    console.log('cleanup deleted', d.affectedRows);
  }
})().catch((e) => console.error('ERR', e.message))
  .finally(() => db.end().then(() => process.stdout.write('', () => process.exit(0))));
