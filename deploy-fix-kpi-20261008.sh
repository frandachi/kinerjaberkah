#!/bin/bash
# ============================================================
# DEPLOY FIX INKONSISTENSI KPI INDIVIDU (15 vs 14,88 & 3 vs 2,5)
# Tanggal: 2026-10-08
# Target:  pasiongo@36.50.77.78 -p 64000
# Path:    /home/pasiongo/public_html/kinerjaberkah/
# ============================================================
set -e

SSH_HOST="36.50.77.78"
SSH_PORT="64000"
SSH_USER="pasiongo"
SSH_PASS='V.6cx@6yRf_=S)*'
REMOTE_DIR="/home/pasiongo/public_html/kinerjaberkah"
LOCAL_DIR="/Users/pengawasan/Divisi TI/KPI Kinerja/kinerjaberkah"
BACKUP_DIR="${REMOTE_DIR}/_backup_fix_20261008_$(date +%H%M%S)"
LOG_FILE="${LOCAL_DIR}/deploy-fix-kpi-$(date +%Y%m%d).log"

echo "===== DEPLOY FIX KPI INKONSISTENSI =====" | tee "$LOG_FILE"
echo "Waktu mulai: $(date)" | tee -a "$LOG_FILE"

# --- LANGKAH 1: Test Koneksi ---
echo ""
echo "[1/7] Testing koneksi SSH ke ${SSH_USER}@${SSH_HOST}:${SSH_PORT}..."
if sshpass -p "$SSH_PASS" ssh -o ConnectTimeout=30 -o StrictHostKeyChecking=no \
       -p "$SSH_PORT" "${SSH_USER}@${SSH_HOST}" "echo OK && hostname && pwd" >> "$LOG_FILE" 2>&1
then
  echo "  ✓ Koneksi SSH berhasil."
else
  echo "  ✗ GAGAL konek SSH. Periksa password / port / jaringan."
  echo "    Tail log:"; tail -10 "$LOG_FILE"
  exit 1
fi

# --- LANGKAH 2: Backup file lama di server ---
echo ""
echo "[2/7] Backup file lama ke ${BACKUP_DIR} ..."
sshpass -p "$SSH_PASS" ssh -p "$SSH_PORT" -o StrictHostKeyChecking=no \
  "${SSH_USER}@${SSH_HOST}" "\
    mkdir -p '${BACKUP_DIR}/server/routes' && \
    mkdir -p '${BACKUP_DIR}/assets' && \
    cp -a '${REMOTE_DIR}/server/routes/kpis.js' '${BACKUP_DIR}/server/routes/kpis.js' 2>/dev/null || true && \
    cp -a '${REMOTE_DIR}/assets/kpi-individu-export-Core01.js' '${BACKUP_DIR}/assets/kpi-individu-export-Core01.js' 2>/dev/null || true && \
    ls -laR '${BACKUP_DIR}' " >> "$LOG_FILE" 2>&1
echo "  ✓ Backup selesai (jika ada file)."

# --- LANGKAH 3: Upload server/routes/kpis.js ---
echo ""
echo "[3/7] Upload server/routes/kpis.js (DEDUP KPI ROW PEGAWAI)..."
sshpass -p "$SSH_PASS" scp -P "$SSH_PORT" -o StrictHostKeyChecking=no \
  "${LOCAL_DIR}/server/routes/kpis.js" \
  "${SSH_USER}@${SSH_HOST}:${REMOTE_DIR}/server/routes/kpis.js.new" >> "$LOG_FILE" 2>&1
sshpass -p "$SSH_PASS" ssh -p "$SSH_PORT" -o StrictHostKeyChecking=no \
  "${SSH_USER}@${SSH_HOST}" "\
    mv '${REMOTE_DIR}/server/routes/kpis.js.new' '${REMOTE_DIR}/server/routes/kpis.js' && \
    node --check '${REMOTE_DIR}/server/routes/kpis.js' && echo SYNTAX_OK" >> "$LOG_FILE" 2>&1
if tail -3 "$LOG_FILE" | grep -q "SYNTAX_OK"
then
  echo "  ✓ kpis.js terupload & syntax VALID."
else
  echo "  ⚠ Periksa log kpis.js syntax check:"
  tail -5 "$LOG_FILE"
fi

# --- LANGKAH 4: Upload assets/kpi-individu-export-Core01.js ---
echo ""
echo "[4/7] Upload assets/kpi-individu-export-Core01.js (fmtValue integer no-desimal)..."
sshpass -p "$SSH_PASS" scp -P "$SSH_PORT" -o StrictHostKeyChecking=no \
  "${LOCAL_DIR}/assets/kpi-individu-export-Core01.js" \
  "${SSH_USER}@${SSH_HOST}:${REMOTE_DIR}/assets/kpi-individu-export-Core01.js.new" >> "$LOG_FILE" 2>&1
sshpass -p "$SSH_PASS" ssh -p "$SSH_PORT" -o StrictHostKeyChecking=no \
  "${SSH_USER}@${SSH_HOST}" "\
    mv '${REMOTE_DIR}/assets/kpi-individu-export-Core01.js.new' '${REMOTE_DIR}/assets/kpi-individu-export-Core01.js' && \
    echo FILE_SIZE: && ls -la '${REMOTE_DIR}/assets/kpi-individu-export-Core01.js' | awk '{print \$5}'" >> "$LOG_FILE" 2>&1
echo "  ✓ Core01.js terupload."

# --- LANGKAH 5: Restart service Node/PM2 ---
echo ""
echo "[5/7] Restart service Express server..."
sshpass -p "$SSH_PASS" ssh -p "$SSH_PORT" -o StrictHostKeyChecking=no \
  "${SSH_USER}@${SSH_HOST}" "\
    cd '${REMOTE_DIR}' && \
    (command -v pm2 >/dev/null 2>&1 && {
       echo '--- pm2 list ---' && pm2 list 2>&1 | head -10
       pm2 restart all 2>&1 | tail -5
       sleep 2 && pm2 list 2>&1 | tail -5
    }) || (
      command -v systemctl >/dev/null 2>&1 && {
        echo '--- cek service via systemctl (butuh sudo) ---'
        systemctl --user list-units --type=service 2>&1 | grep -i node || true
      } || echo 'pm2 & systemctl tidak ditemukan — restart manual server node!'
    )
    echo '--- Cek port listen ---'
    (ss -tlnp 2>/dev/null || netstat -tlnp 2>/dev/null) | grep -E ':(3000|8080|5173|3001|5432)' || echo 'tidak ada port yang match; cek dengan ss -tlnp'" >> "$LOG_FILE" 2>&1
echo "  ✓ Restart perintah dieksekusi (cek log)."

# --- LANGKAH 6: Optional — Bersihkan cache HTTP ---
echo ""
echo "[6/7] (Opsional) Hapus cache client tidak bisa dari server. Suruh user hard-refresh."
echo "    Buka browser → tekan: Cmd+Shift+R (Mac) / Ctrl+Shift+R (Windows/Linux)."

# --- LANGKAH 7: Validasi ---
echo ""
echo "[7/7] Log ringkasan deployment:"
tail -30 "$LOG_FILE"

echo ""
echo "===== SELESAI ====="
echo "Backup file lama disimpan di server: ${BACKUP_DIR}"
echo "Full log disimpan di lokal: ${LOG_FILE}"
echo ""
echo "## CHECKLIST VERIFIKASI SETELAH DEPLOY ##"
echo "  [ ] Login sebagai Abdilla Fansuri (Pemimpin Divisi Audit Internal)"
echo "  [ ] Buka: Scorecard KPI Individu → lihat KPI 'Potensi Kerugian yang Teridentifikasi dari Audit'"
echo "  [ ] Pastikan kolom Jan:"
echo "        Realisasi = 15  (bukan 14,88)"
echo "        Target    = 3   (bukan 2,5)"
echo "        Format    = bilangan bulat tanpa ,00 (separator koma id-ID untuk non-integer)"
echo "  [ ] Bandingkan dengan Form e-form → NILAI HARUS SAMA PERSIS!"
echo "  [ ] Jika tetap muncul 14,88/2,5 → Jalankan tombol 'Reaggregate Master KPI' di KPI Management."
echo ""
