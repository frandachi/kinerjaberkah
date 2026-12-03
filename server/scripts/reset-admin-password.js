#!/usr/bin/env node
/**
 * Reset password semua user role = 'admin' menjadi pi123##
 *
 * Usage (di server):
 *   node scripts/reset-admin-password.js --dry-run
 *   node scripts/reset-admin-password.js
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const bcrypt = require('bcryptjs');
const db = require('../db');

const DRY = process.argv.includes('--dry-run');
const NEW_PASSWORD = 'pi123##';
const BCRYPT_ROUNDS = 12;

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

async function hasColumn(name) {
  const [rows] = await db.query('SHOW COLUMNS FROM users LIKE ?', [name]);
  return rows.length > 0;
}

async function main() {
  console.log("=== Reset password role 'admin' ===");
  console.log('Mode:', DRY ? 'DRY-RUN' : 'WRITE');
  console.log('DB:', process.env.DB_NAME, '@', process.env.DB_HOST);

  const [users] = await db.query(
    "SELECT id, username, name, role FROM users WHERE LOWER(TRIM(role)) = 'admin' ORDER BY username"
  );
  console.log(`Target admin: ${users.length}`);
  users.slice(0, 20).forEach((u) => console.log(`  - ${u.username} (${u.name || '-'})`));
  if (users.length > 20) console.log(`  ... +${users.length - 20} lagi`);

  if (DRY || users.length === 0) {
    await db.end();
    return;
  }

  const backupTable = `users_pwd_backup_admin_${stamp()}`;
  await db.query(
    `CREATE TABLE \`${backupTable}\` AS SELECT id, username, role, password FROM users WHERE LOWER(TRIM(role)) = 'admin'`
  );
  console.log(`Backup: ${backupTable}`);

  const hash = await bcrypt.hash(NEW_PASSWORD, BCRYPT_ROUNDS);
  const resetLock = (await hasColumn('failed_attempts')) && (await hasColumn('locked_until'));
  const ids = users.map((u) => u.id);
  const placeholders = ids.map(() => '?').join(',');

  let sql = `UPDATE users SET password = ?`;
  const params = [hash];
  if (await hasColumn('password_changed_at')) {
    sql += ', password_changed_at = NOW()';
  }
  if (resetLock) {
    sql += ', failed_attempts = 0, locked_until = NULL';
  }
  sql += ` WHERE id IN (${placeholders})`;
  params.push(...ids);

  const [r] = await db.query(sql, params);
  console.log(`Selesai. Password direset: ${r.affectedRows}`);
  console.log(`Password baru: ${NEW_PASSWORD}`);
  console.log(`Rollback: UPDATE users u JOIN \`${backupTable}\` b ON b.id = u.id SET u.password = b.password;`);
  await db.end();
}

main().catch(async (err) => {
  console.error('ERROR:', err.message);
  try { await db.end(); } catch (e) { /* ignore */ }
  process.exit(1);
});
