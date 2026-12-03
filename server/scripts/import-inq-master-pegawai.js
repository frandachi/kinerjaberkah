#!/usr/bin/env node
/**
 * Import pegawai from inqMasterPegawaiByKondisi JSON dump.
 * Usage: node scripts/import-inq-master-pegawai.js /path/to/response.json
 */
require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');
const { syncPegawaiList } = require('../lib/hris-upsert');
const db = require('../db');

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: node scripts/import-inq-master-pegawai.js <json-file>');
    process.exit(1);
  }
  const abs = path.resolve(file);
  if (!fs.existsSync(abs)) {
    console.error('File not found:', abs);
    process.exit(1);
  }

  console.log('Reading', abs);
  const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
  const rows = Array.isArray(raw) ? raw : raw.data;
  if (!Array.isArray(rows)) {
    console.error('JSON must be an array or { data: [] }');
    process.exit(1);
  }
  console.log('rows=', rows.length);

  const before = await db.query('SELECT COUNT(*) AS c FROM pegawai');
  console.log('pegawai_before=', before[0][0].c);

  const result = await syncPegawaiList(rows);
  console.log('result', result);

  const after = await db.query(`
    SELECT
      COUNT(*) AS pegawai,
      SUM(status='aktif') AS aktif,
      SUM(status='non_aktif') AS non_aktif
    FROM pegawai
  `);
  const users = await db.query('SELECT COUNT(*) AS c FROM users');
  console.log('pegawai_after=', after[0][0]);
  console.log('users_after=', users[0][0].c);
  process.exit(0);
}

main().catch((e) => {
  console.error('IMPORT FAILED', e);
  process.exit(1);
});
