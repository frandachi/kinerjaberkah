#!/usr/bin/env node
/**
 * Tambahan akun admin untuk pemimpin unit yang belum ter-cover batch utama
 * (kebanyakan Pj. Pemimpin Divisi / Project Leader / Pemimpin Departemen khusus):
 * Human Capital, Perencanaan Strategis, Teknologi Informasi, Penyelamatan Kredit,
 * Umum, SME, Unit Usaha Syariah, Project Leader Corporate Culture,
 * Departemen Hukum, Departemen Pelindungan Konsumen, Departemen Marcomm, UKK APU PPT.
 *
 * Password: <Kata mudah><4 angka> contoh: Berkah4821
 * Usage: node scripts/create-admin-pemimpin-tambahan.js --dry-run
 *        node scripts/create-admin-pemimpin-tambahan.js --write --out=/tmp/akun-tambahan.json
 */
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../db');

const DRY = process.argv.includes('--dry-run') || !process.argv.includes('--write');
const OUT_ARG = process.argv.find((a) => a.startsWith('--out='));
const OUT = OUT_ARG ? OUT_ARG.slice('--out='.length) : '/tmp/akun-pemimpin-tambahan.json';
const BCRYPT_ROUNDS = 12;
const WORDS = ['Berkah', 'Sumut', 'Kinerja', 'Hebat', 'Maju', 'Jaya', 'Prima', 'Unggul', 'Cerdas', 'Tangguh'];

// label diminta user -> pegawai_id hasil verifikasi data pegawai produksi 2026-10-22
const TARGETS = [
  { label: 'Human Capital', pegawai_id: 'peg_all_2537' },
  { label: 'Perencanaan Strategis', pegawai_id: 'peg_all_1958' },
  { label: 'Teknologi Informasi', pegawai_id: 'peg_all_2491' },
  { label: 'Divisi Penyelamatan Kredit', pegawai_id: 'peg_all_2401' },
  { label: 'Divisi Umum', pegawai_id: 'peg_all_2532' },
  { label: 'Divisi SME', pegawai_id: 'peg_all_1637' },
  { label: 'Unit Usaha Syariah', pegawai_id: 'peg_all_1774' },
  { label: 'Project Leader Corporate Culture', pegawai_id: 'peg_all_2031' },
  { label: 'Departemen Hukum', pegawai_id: 'peg_all_2598' },
  { label: 'Departemen Pelindungan Konsumen', pegawai_id: 'peg_all_2269' },
  { label: 'Departemen Marcomm', pegawai_id: 'peg_all_2591' },
  { label: 'Unit UKK APU PPT', pegawai_id: 'peg_all_2610' },
];

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
function easyPassword(used) {
  for (let i = 0; i < 200; i += 1) {
    const pwd = `${WORDS[crypto.randomInt(WORDS.length)]}${crypto.randomInt(1000, 10000)}`;
    if (!used.has(pwd)) { used.add(pwd); return pwd; }
  }
  return `Berkah${crypto.randomInt(100000, 1000000)}`;
}
async function hasColumn(name) {
  const [rows] = await db.query('SHOW COLUMNS FROM users LIKE ?', [name]);
  return rows.length > 0;
}

async function main() {
  console.log('Mode:', DRY ? 'DRY-RUN' : 'WRITE');
  const plan = [];
  for (const t of TARGETS) {
    const [peg] = await db.query('SELECT id, name, npp, jabatan, unit_name FROM pegawai WHERE id = ?', [t.pegawai_id]);
    if (!peg.length) { console.log('TIDAK DITEMUKAN pegawai', t.label, t.pegawai_id); continue; }
    const p = peg[0];
    let user = null;
    const [byPeg] = await db.query('SELECT id, username, role FROM users WHERE pegawai_id = ? LIMIT 1', [p.id]);
    if (byPeg.length) user = byPeg[0];
    if (!user && p.npp) {
      const [byNpp] = await db.query('SELECT id, username, role FROM users WHERE npp = ? LIMIT 1', [p.npp]);
      if (byNpp.length) user = byNpp[0];
    }
    plan.push({ ...t, ...p, existing: user });
    console.log(`  ${t.label}: ${p.name} | ${p.jabatan} | ${p.unit_name} | user=${user ? user.username + '/' + user.role : 'BELUM ADA'}`);
  }
  console.log('Total target:', plan.length);
  if (DRY) { await db.end(); return; }

  const backupTable = `users_admin_backup_${stamp()}`;
  await db.query(`CREATE TABLE \`${backupTable}\` AS SELECT id, username, npp, role, password FROM users`);
  console.log('Backup user lama:', backupTable);
  const hasLock = (await hasColumn('failed_attempts')) && (await hasColumn('locked_until'));
  const used = new Set();
  const results = [];
  for (const p of plan) {
    const password = easyPassword(used);
    const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    if (p.existing) {
      const sql = hasLock
        ? "UPDATE users SET role='admin', password=?, failed_attempts=0, locked_until=NULL, name=?, jabatan=?, unit_name=?, pegawai_id=? WHERE id=?"
        : "UPDATE users SET role='admin', password=?, name=?, jabatan=?, unit_name=?, pegawai_id=? WHERE id=?";
      await db.query(sql, [hash, p.name, p.jabatan || '', p.unit_name || '', p.id, p.existing.id]);
      results.push({ label: p.label, npp: p.npp, name: p.name, jabatan: p.jabatan, unit_name: p.unit_name, username: p.existing.username, password, role: 'admin', status: 'diperbarui' });
    } else {
      const base = (String(p.npp || '').split('.')[0] || String(p.id).replace(/^peg_/, '')).trim();
      let username = base; let attempt = 0;
      while (attempt < 20) {
        const [ex] = await db.query('SELECT id FROM users WHERE username=? LIMIT 1', [username]);
        if (!ex.length) break;
        attempt += 1; username = attempt === 1 && p.npp ? p.npp : `${base}_${attempt}`;
      }
      const id = `user_${Date.now()}_${results.length}_${crypto.randomBytes(3).toString('hex')}`;
      await db.query(
        `INSERT INTO users (id, pegawai_id, name, username, password, jabatan, unit_name, role, supervisi_approval, npp) VALUES (?,?,?,?,?,?,?,'admin','',?)`,
        [id, p.id, p.name || username, username, hash, p.jabatan || '', p.unit_name || '', p.npp || username]);
      results.push({ label: p.label, npp: p.npp, name: p.name, jabatan: p.jabatan, unit_name: p.unit_name, username, password, role: 'admin', status: 'dibuat' });
    }
  }
  fs.writeFileSync(OUT, JSON.stringify({ generated_at: new Date().toISOString(), backup_table: backupTable, accounts: results }, null, 2));
  console.log(`Selesai. Total: ${results.length} (dibuat ${results.filter(r=>r.status==='dibuat').length}, diperbarui ${results.filter(r=>r.status==='diperbarui').length})`);
  console.log('File hasil:', OUT);
  await db.end();
}
main().catch(async (e) => { console.error('ERROR:', e.message); try { await db.end(); } catch {} process.exit(1); });
