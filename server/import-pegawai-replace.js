/**
 * Full-replace import pegawai from BEST Excel.
 * - Timpa semua data pegawai sesuai Excel (upsert by NPP)
 * - Timpa jabatan (+ unit/nama) di pegawai & users terhubung
 * - Pegawai lama yang NPP-nya tidak ada di Excel → dihapus
 *   (users terkait: lepaskan pegawai_id, jabatan/unit dikosongkan kecuali superadmin)
 *
 * Usage (di server, folder server/):
 *   node import-pegawai-replace.js "/path/to/file.xlsx"
 */
const xlsx = require('xlsx');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

// Hanya .env lokal server (prod cPanel) — jangan pakai .env.production remote lain
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });
const db = require('./db');
const { canonUnit } = require('./lib/sync-kpi-unit-from-pemimpin');

function pick(row, names) {
  for (const n of names) {
    if (row[n] != null && String(row[n]).trim() !== '') return String(row[n]).trim();
  }
  // header Excel kadang punya newline
  const keys = Object.keys(row || {});
  for (const want of names) {
    const w = want.toLowerCase().replace(/\s+/g, ' ');
    const hit = keys.find((k) => k.toLowerCase().replace(/\s+/g, ' ').replace(/\n/g, ' ').trim() === w);
    if (hit && row[hit] != null && String(row[hit]).trim() !== '') return String(row[hit]).trim();
  }
  return '';
}

function normalizeRows(sheetRows) {
  const out = [];
  const seen = new Map();
  for (const row of sheetRows) {
    const npp = pick(row, ['NPP', 'npp']);
    const name = pick(row, ['Nama', 'nama', 'Name']);
    const unit_name = pick(row, ['Unit Kerja', 'unit_kerja', 'Unit', 'Unit Name']);
    const jabatan = pick(row, [
      'Nama Jabatan',
      'Nama \nJabatan',
      'Kelompok Jabatan',
      'Kelompok \nJabatan',
      'Jabatan',
      'jabatan',
      'Kelompok  Jabatan',
    ]);
    if (!npp || !name) continue;
    const rec = {
      npp,
      name,
      jabatan: jabatan || '-',
      // Canon alias (mis. Mal Pelayanan Publik → MPP) agar nama unit lama tidak masuk lagi
      unit_name: canonUnit(unit_name || '-') || '-',
      status: 'aktif',
    };
    // NPP duplikat di Excel → baris terakhir menang
    seen.set(npp, rec);
  }
  for (const rec of seen.values()) out.push(rec);
  return out;
}

async function main() {
  const filePath = process.argv[2];
  if (!filePath || !fs.existsSync(filePath)) {
    console.error('Usage: node import-pegawai-replace.js <xlsx>');
    process.exit(1);
  }

  console.log('File:', filePath);
  console.log('DB:', process.env.DB_HOST, process.env.DB_NAME, process.env.DB_USER);

  const wb = xlsx.readFile(filePath);
  const sheetName = wb.SheetNames[0];
  const raw = xlsx.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
  const rows = normalizeRows(raw);
  console.log(`Sheet "${sheetName}" raw=${raw.length} unique_npp=${rows.length}`);

  if (rows.length < 100) {
    console.error('Abort: terlalu sedikit baris — cek mapping kolom Excel.');
    process.exit(1);
  }

  const jabatanSet = new Set(rows.map((r) => r.jabatan).filter(Boolean));
  const unitSet = new Set(rows.map((r) => r.unit_name).filter(Boolean));
  console.log('unique jabatan=', jabatanSet.size, 'unique unit=', unitSet.size);

  const [[before]] = await db.query('SELECT COUNT(*) AS c FROM pegawai');
  const [[beforeJ]] = await db.query(
    `SELECT COUNT(DISTINCT jabatan) AS c FROM pegawai WHERE jabatan IS NOT NULL AND jabatan != '' AND jabatan != '-'`
  );
  console.log('before pegawai=', before.c, 'distinct_jabatan=', beforeJ.c);

  // Pastikan kolom status ada
  try {
    const [cols] = await db.query("SHOW COLUMNS FROM pegawai LIKE 'status'");
    if (!cols.length) {
      await db.query(
        "ALTER TABLE pegawai ADD COLUMN status VARCHAR(32) NOT NULL DEFAULT 'aktif' AFTER unit_name"
      );
    }
  } catch (e) {
    console.warn('status column check:', e.message);
  }

  const conn = await db.getConnection();
  await conn.beginTransaction();
  let inserted = 0;
  let updated = 0;
  let deleted = 0;
  let usersSynced = 0;

  try {
    const [existing] = await conn.query('SELECT id, npp FROM pegawai');
    const byNpp = new Map(existing.map((p) => [String(p.npp).trim(), p.id]));
    const keepIds = new Set();

    for (const rec of rows) {
      const existingId = byNpp.get(rec.npp);
      if (existingId) {
        await conn.query(
          'UPDATE pegawai SET name=?, jabatan=?, unit_name=?, status=? WHERE id=?',
          [rec.name, rec.jabatan, rec.unit_name, rec.status, existingId]
        );
        const [uRes] = await conn.query(
          `UPDATE users
           SET name=?, jabatan=?, unit_name=?, npp=?
           WHERE pegawai_id=? AND role != 'superadmin'`,
          [rec.name, rec.jabatan, rec.unit_name, rec.npp, existingId]
        );
        usersSynced += uRes.affectedRows || 0;
        keepIds.add(existingId);
        updated++;
      } else {
        const id = crypto.randomUUID();
        await conn.query(
          'INSERT INTO pegawai (id, name, npp, jabatan, unit_name, status) VALUES (?, ?, ?, ?, ?, ?)',
          [id, rec.name, rec.npp, rec.jabatan, rec.unit_name, rec.status]
        );
        // sync user by npp if exists
        const [uRes] = await conn.query(
          `UPDATE users
           SET name=?, jabatan=?, unit_name=?, pegawai_id=?, npp=?
           WHERE npp=? AND role != 'superadmin'`,
          [rec.name, rec.jabatan, rec.unit_name, id, rec.npp, rec.npp]
        );
        usersSynced += uRes.affectedRows || 0;
        keepIds.add(id);
        byNpp.set(rec.npp, id);
        inserted++;
      }
    }

    // Pegawai lama yang tidak ada di Excel → nonaktifkan saja
    // (hindari DELETE: FK users/mutations ON DELETE RESTRICT)
    const staleIds = existing.map((p) => p.id).filter((id) => !keepIds.has(id));
    let deactivated = 0;
    if (staleIds.length) {
      const chunk = 200;
      for (let i = 0; i < staleIds.length; i += chunk) {
        const part = staleIds.slice(i, i + chunk);
        const [res] = await conn.query(
          `UPDATE pegawai SET status='non_aktif' WHERE id IN (?)`,
          [part]
        );
        deactivated += res.affectedRows || part.length;
      }
    }
    deleted = 0;
    console.log('stale deactivated=', deactivated);

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  const [[after]] = await db.query('SELECT COUNT(*) AS c FROM pegawai');
  const [[afterJ]] = await db.query(
    `SELECT COUNT(DISTINCT jabatan) AS c FROM pegawai WHERE jabatan IS NOT NULL AND jabatan != '' AND jabatan != '-'`
  );
  const [jabSample] = await db.query(
    `SELECT jabatan, COUNT(*) n FROM pegawai
     WHERE jabatan IS NOT NULL AND jabatan != '' AND jabatan != '-'
     GROUP BY jabatan ORDER BY n DESC LIMIT 15`
  );

  console.log('--- RESULT ---');
  console.log({ inserted, updated, deleted, usersSynced });
  console.log('after pegawai=', after.c, 'distinct_jabatan=', afterJ.c);
  console.log('top jabatan:', jabSample.map((r) => `${r.jabatan}(${r.n})`).join(' | '));

  await db.end();
}

main().catch((err) => {
  console.error('IMPORT FAILED:', err.message);
  console.error(err.stack);
  process.exit(1);
});
