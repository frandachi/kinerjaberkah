require('dotenv').config({ path: __dirname + '/.env', quiet: true });
const jwt = require('jsonwebtoken');
const db = require('./db');
const B = 'https://pasiongov.com/kinerjaberkah/api/users/role-permissions';
(async () => {
  const [[su]] = await db.query("SELECT id, username, role, unit_name, jabatan FROM users WHERE username='superadmin' LIMIT 1");
  const tok = jwt.sign({ id: su.id, username: su.username, role: 'superadmin', unit_name: su.unit_name, jabatan: su.jabatan }, process.env.JWT_SECRET, { expiresIn: '2m' });
  const [rows] = await db.query('SELECT role_id, LENGTH(permissions) len, updated_by, updated_at FROM role_permissions');
  console.log('stored', JSON.stringify(rows));
  const get = await fetch(B, { headers: { Authorization: 'Bearer ' + tok } });
  const cur = await get.json();
  const perms = cur.permissions || {};
  console.log('GET', get.status, 'keys', Object.keys(perms).length, 'sample', Object.keys(perms).slice(0, 3));
  const body = JSON.stringify({ permissions: perms, role_id: 'admin' });
  console.log('payload bytes', body.length);
  try {
    const r = await fetch(B, { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body });
    const t = await r.text();
    console.log('POST', r.status, r.headers.get('server'), t.slice(0, 300));
  } catch (e) {
    console.log('POST threw', e.message, e.cause && (e.cause.code || e.cause.message));
  }
})().catch((e) => console.error('ERROR', e.message)).finally(() => db.end().then(() => process.stdout.write('', () => process.exit(0))));
