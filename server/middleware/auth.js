const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const db = require('../db');

// Revocation store untuk logout. Memakai file agar tetap berlaku lintas
// worker/parent Passenger dan saat proses di-restart (bukan hanya in-memory).
const REVOKE_DIR = process.env.TOKEN_REVOKE_DIR || path.join(__dirname, '..', 'storage', 'revoked-tokens');
const memoryBlacklist = new Map(); // token -> expiresAt (cache cepat)
let revokeDirReady = false;

function ensureRevokeDir() {
  if (revokeDirReady) return;
  try {
    fs.mkdirSync(REVOKE_DIR, { recursive: true });
  } catch (_) {
    // biarkan; masih ada fallback in-memory
  }
  revokeDirReady = true;
}

function tokenKey(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function isTokenBlacklisted(token) {
  if (!token) return false;

  const memExp = memoryBlacklist.get(token);
  if (memExp) {
    if (memExp > Date.now()) return true;
    memoryBlacklist.delete(token);
  }

  ensureRevokeDir();
  try {
    const file = path.join(REVOKE_DIR, `${tokenKey(token)}.json`);
    if (!fs.existsSync(file)) return false;
    const exp = Number(fs.readFileSync(file, 'utf8')) || 0;
    if (exp > Date.now()) return true;
    try { fs.unlinkSync(file); } catch (_) {}
    return false;
  } catch (_) {
    return false;
  }
}

function blacklistToken(token, ttlMs) {
  if (!token) return;

  let ttl = ttlMs;
  if (!ttl) {
    try {
      const decoded = jwt.decode(token);
      ttl = decoded && decoded.exp
        ? Math.max(1000, decoded.exp * 1000 - Date.now() + 5000)
        : 8 * 60 * 60 * 1000;
    } catch (_) {
      ttl = 8 * 60 * 60 * 1000;
    }
  }

  const expiresAt = Date.now() + ttl;
  memoryBlacklist.set(token, expiresAt);

  ensureRevokeDir();
  try {
    fs.writeFileSync(
      path.join(REVOKE_DIR, `${tokenKey(token)}.json`),
      String(expiresAt),
      { mode: 0o600 }
    );
  } catch (error) {
    console.error('blacklistToken error:', error.message);
  }
}

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Akses ditolak. Token tidak ditemukan.' });
  }

  // Token yang sudah logout tidak boleh dipakai lagi.
  if (isTokenBlacklisted(token)) {
    return res.status(401).json({ message: 'Token sudah dibatalkan (logout). Silakan login ulang.' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    // 401 (bukan 403): FE sudah clear token + redirect login pada 401.
    // Token expired/invalid setelah refresh sering terlihat sebagai "page gagal".
    if (err) {
      return res.status(401).json({ message: 'Token tidak valid atau sudah kadaluarsa.' });
    }

    if (user && (user.purpose === 'mfa' || user.purpose === 'mfa-enroll')) {
      return res.status(403).json({ message: 'Selesaikan verifikasi MFA terlebih dahulu.' });
    }
    
    db.query('SELECT status FROM users WHERE id = ? LIMIT 1', [user.id])
      .then(([rows]) => {
        const status = String((rows[0] && rows[0].status) || '').toLowerCase();
        if (status === 'nonaktif') {
          return res.status(403).json({ message: 'Akun nonaktif. Hubungi administrator.' });
        }
        req.user = user;
        next();
      })
      .catch(() => {
        req.user = user;
        next();
      });
  });
};

// Tetap kompatibel dengan `require('../middleware/auth')` (dipakai banyak route),
// sekaligus mengekspos helper blacklist untuk route logout.
module.exports = authenticateToken;
module.exports.authenticateToken = authenticateToken;
module.exports.blacklistToken = blacklistToken;
module.exports.isTokenBlacklisted = isTokenBlacklisted;
