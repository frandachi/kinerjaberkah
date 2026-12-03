#!/usr/bin/env node
/**
 * Buat / naikkan akun pemimpin menjadi role admin + password acak mudah.
 *
 * Target jabatan (awal jabatan, bukan Wakil/Pj/Pjs/Plt):
 *   - Pemimpin Divisi / Kepala Divisi
 *   - Pemimpin Cabang (termasuk Cabang Koordinator) / Kepala Cabang
 *   - Pemimpin Cabang Pembantu / Pemimpin Capem
 *   - Pemimpin Unit / Pemimpin UKK / Kepala Unit
 *
 * Password: <Kata mudah><4 angka>  contoh: Berkah4821
 * Memenuhi: >= 8 karakter, huruf besar, huruf kecil, angka.
 *
 * Usage (di server):
 *   node scripts/create-admin-pemimpin.js --dry-run
 *   node scripts/create-admin-pemimpin.js --write --out=/tmp/akun-pemimpin-admin.json
 *
 * --write:
 *   - backup role+password lama ke tabel users_admin_backup_<timestamp>
 *   - user yang sudah ada: role='admin', password diganti, kunci dibuka
 *   - user yang belum ada: dibuat (username = NPP 4 digit awal / NPP utuh bila bentrok)
 *   - hasil plain password HANYA ditulis ke file --out (di /tmp), tidak ke log
 */
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../db');

const DRY = process.argv.includes('--dry-run') || !process.argv.includes('--write');
const OUT_ARG = process.argv.find((a) => a.startsWith('--out='));
const OUT = OUT_ARG ? OUT_ARG.slice('--out='.length) : '/tmp/akun-pemimpin-admin.json';
const BCRYPT_ROUNDS = 12;

const WORDS = ['Berkah', 'Sumut', 'Kinerja', 'Hebat', 'Maju', 'Jaya', 'Prima', 'Unggul', 'Cerdas', 'Tangguh'];

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function easyPassword(used) {
  for (let i = 0; i < 200; i += 1) {
    const word = WORDS[crypto.randomInt(WORDS.length)];
    const num = String(crypto.randomInt(1000, 10000));
    const pwd = `${word}${num}`;
    if (!used.has(pwd)) {
      used.add(pwd);
      return pwd;
    }
  }
  return `Berkah${crypto.randomInt(100000, 1000000)}`;
}

function isExcluded(jabatan) {
  const j = String(jabatan || '').trim();
  return /^wakil\b/i.test(j) || /^pj\b/i.test(j) || /^pjs\b/i.test(j) || /^plt\b/i.test(j) || /\bpelaksana tugas\b/i.test(j);
}

function categoryOf(jabatan) {
  const j = String(jabatan || '').trim();
  if (isExcluded(j)) return null;
  if (/^pemimpin cabang pembantu/i.test(j) || /^pemimpin capem/i.test(j)) return 'Pemimpin Cabang Pembantu';
  if (/^pemimpin cabang ko+ordinator/i.test(j) || /^pemimpin cabang kordinator/i.test(j)) return 'Pemimpin Cabang Koordinator';
  if (/^pemimpin cabang\b/i.test(j) || /^kepala cabang\b/i.test(j)) return 'Pemimpin Cabang';
  if (/^pemimpin divisi\b/i.test(j) || /^kepala divisi\b/i.test(j)) return 'Pemimpin Divisi';
  if (/^pemimpin unit\b/i.test(j) || /^pemimpin ukk\b/i.test(j) || /^kepala unit\b/i.test(j)) return 'Pemimpin Unit';
  return null;
}

async function hasColumn(name) {
  const [rows] = await db.query('SHOW COLUMNS FROM users LIKE ?', [name]);
  return rows.length > 0;
}

async function main() {
  console.log('=== Create admin pemimpin ===');
  console.log('Mode:', DRY ? 'DRY-RUN' : 'WRITE');
  console.log('DB:', process.env.DB_NAME, '@', process.env.DB_HOST);

  const [pegawai] = await db.query(
    'SELECT id, name, npp, jabatan, unit_name FROM pegawai ORDER BY unit_name, name'
  );

  const targets = [];
  const seenNpp = new Map();
  for (const p of pegawai) {
    const cat = categoryOf(p.jabatan);
    if (!cat) continue;
    const npp = String(p.npp || '').trim();
    const key = npp || p.id;
    if (seenNpp.has(key)) {
      console.log(`  duplikat pegawai dilewati: ${p.name} (${npp}) jabatan ${p.jabatan}`);
      continue;
    }
    seenNpp.set(key, true);
    targets.push({ ...p, npp, category: cat });
  }

  const byCat = {};
  for (const t of targets) byCat[t.category] = (byCat[t.category] || 0) + 1;
  console.log('Target per kategori:', byCat);
  console.log('Total target:', targets.length);

  // Petakan user yang sudah ada (per pegawai_id, lalu NPP)
  const plan = [];
  for (const t of targets) {
    let user = null;
    const [byPeg] = await db.query('SELECT id, username, role, npp FROM users WHERE pegawai_id = ? LIMIT 1', [t.id]);
    if (byPeg.length) user = byPeg[0];
    if (!user && t.npp) {
      const [byNpp] = await db.query('SELECT id, username, role, npp, pegawai_id FROM users WHERE npp = ? LIMIT 1', [t.npp]);
      if (byNpp.length) user = byNpp[0];
    }
    plan.push({ ...t, existing: user });
  }

  const existing = plan.filter((p) => p.existing);
  const missing = plan.filter((p) => !p.existing);
  const alreadyAdmin = existing.filter((p) => p.existing.role === 'admin');
  console.log(`Sudah punya user: ${existing.length} (admin: ${alreadyAdmin.length}, bukan admin: ${existing.length - alreadyAdmin.length})`);
  console.log(`Belum punya user (akan dibuat): ${missing.length}`);
  plan.slice(0, 8).forEach((p) => console.log(`  contoh: ${p.name} | ${p.jabatan} | ${p.unit_name} | user=${p.existing ? p.existing.username + '/' + p.existing.role : '-'}`));
  if (missing.length) {
    console.log('Belum punya user:');
    missing.forEach((p) => console.log(`  - ${p.name} | ${p.npp} | ${p.jabatan} | ${p.unit_name}`));
  }

  if (DRY) {
    await db.end();
    return;
  }

  const backupTable = `users_admin_backup_${stamp()}`;
  await db.query(`CREATE TABLE \`${backupTable}\` AS SELECT id, username, npp, role, password FROM users`);
  console.log('Backup user lama:', backupTable);

  const hasLock = (await hasColumn('failed_attempts')) && (await hasColumn('locked_until'));
  const usedPwd = new Set();
  const results = [];
  let created = 0;
  let updated = 0;

  for (const p of plan) {
    const password = easyPassword(usedPwd);
    const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    if (p.existing) {
      const sql = hasLock
        ? "UPDATE users SET role = 'admin', password = ?, failed_attempts = 0, locked_until = NULL, name = ?, jabatan = ?, unit_name = ?, pegawai_id = ? WHERE id = ?"
        : "UPDATE users SET role = 'admin', password = ?, name = ?, jabatan = ?, unit_name = ?, pegawai_id = ? WHERE id = ?";
      await db.query(sql, [hash, p.name || p.existing.username, p.jabatan || '', p.unit_name || '', p.id, p.existing.id]);
      results.push({
        npp: p.npp, name: p.name, jabatan: p.jabatan, unit_name: p.unit_name, kategori: p.category,
        username: p.existing.username, password, role: 'admin', status: 'diperbarui',
      });
      updated += 1;
    } else {
      // Username: 4 karakter awal NPP (pola lama), fallback NPP utuh, lalu suffix.
      const base = (p.npp.split('.')[0] || p.npp || String(p.id).replace(/^peg_/, '')).trim();
      let username = base;
      let attempt = 0;
      while (attempt < 20) {
        const [exists] = await db.query('SELECT id FROM users WHERE username = ? LIMIT 1', [username]);
        if (!exists.length) break;
        attempt += 1;
        username = attempt === 1 && p.npp ? p.npp : `${base}_${attempt}`;
      }
      const id = `user_${Date.now()}_${created}_${crypto.randomBytes(3).toString('hex')}`;
      let nppValue = p.npp || username;
      try {
        await db.query(
          `INSERT INTO users (id, pegawai_id, name, username, password, jabatan, unit_name, role, supervisi_approval, npp)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'admin', '', ?)`,
          [id, p.id, p.name || username, username, hash, p.jabatan || '', p.unit_name || '', nppValue]
        );
      } catch (e) {
        if (!/duplicate/i.test(String(e.message || ''))) throw e;
        nppValue = `${nppValue}_${created + 1}`;
        await db.query(
          `INSERT INTO users (id, pegawai_id, name, username, password, jabatan, unit_name, role, supervisi_approval, npp)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'admin', '', ?)`,
          [id, p.id, p.name || username, username, hash, p.jabatan || '', p.unit_name || '', nppValue]
        );
      }
      results.push({
        npp: p.npp, name: p.name, jabatan: p.jabatan, unit_name: p.unit_name, kategori: p.category,
        username, password, role: 'admin', status: 'dibuat',
      });
      created += 1;
    }
  }

  fs.writeFileSync(OUT, JSON.stringify({ generated_at: new Date().toISOString(), backup_table: backupTable, accounts: results }, null, 2));
  console.log(`Selesai. Dibuat: ${created}, diperbarui: ${updated}, total: ${results.length}`);
  console.log('File hasil (berisi password, jaga kerahasiaannya):', OUT);
  console.log(`Rollback role+password: UPDATE users u JOIN \`${backupTable}\` b ON b.id = u.id SET u.role = b.role, u.password = b.password; (user baru hapus manual dari file hasil status=dibuat)`);
  await db.end();
}

main().catch(async (err) => {
  console.error('ERROR:', err.message);
  try { await db.end(); } catch (e) { /* ignore */ }
  process.exit(1);
});
