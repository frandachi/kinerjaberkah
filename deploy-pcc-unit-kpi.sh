#!/bin/bash
# Deploy & jalankan perbaikan KPI Unit "Project Team Corporate Culture & Service" (PCC)
# di server produksi. Server punya rate-limit koneksi, jadi tiap langkah diberi retry + jeda.

set -u

PROD_HOST="36.50.77.78"
PROD_PORT="64000"
PROD_USER="pasiongo"
PROD_PASS="V.6cx@6yRf_=S)*"
PROD_PATH="/home/pasiongo/kinerjaberkah/server"
LOCAL_SCRIPT="$(cd "$(dirname "$0")" && pwd)/scripts/fix-pcc-unit-kpi.js"

SSH_OPTS="-p ${PROD_PORT} -o StrictHostKeyChecking=no -o ConnectTimeout=30 -o ServerAliveInterval=30 -o ServerAliveCountMax=5"

# Jalankan perintah dengan retry (rate-limit server sering reset koneksi).
retry() {
  local desc="$1"; shift
  local tries="$1"; shift
  local i=1
  while [ "$i" -le "$tries" ]; do
    if "$@" 2>&1 | grep -viE "post-quantum|store now|openssh.com|Permanently added"; then
      :
    fi
    # Cek status sebenarnya lewat penanda keluaran
    i=$((i + 1))
    if [ "$i" -le "$tries" ]; then
      echo "   (percobaan $((i-1)) gagal/koneksi diputus — jeda 20s, coba lagi)"
      sleep 20
    fi
  done
}

echo "== 1. Cek koneksi =="
CONNECTED=0
for i in 1 2 3 4; do
  OUT=$(sshpass -p "${PROD_PASS}" ssh ${SSH_OPTS} ${PROD_USER}@${PROD_HOST} 'echo CONNECT_OK' 2>&1 | grep -viE "post-quantum|store now|openssh.com|Permanently added")
  if echo "$OUT" | grep -q CONNECT_OK; then CONNECTED=1; echo "   CONNECT_OK"; break; fi
  echo "   gagal (percobaan $i), jeda 20s"
  sleep 20
done
[ "$CONNECTED" = "1" ] || { echo "GAGAL koneksi SSH"; exit 1; }

sleep 5
echo "== 2. Upload script =="
UPLOADED=0
for i in 1 2 3 4; do
  sshpass -p "${PROD_PASS}" scp -P ${PROD_PORT} -o StrictHostKeyChecking=no -o ConnectTimeout=30 \
    "${LOCAL_SCRIPT}" ${PROD_USER}@${PROD_HOST}:${PROD_PATH}/fix-pcc-unit-kpi.js >/tmp/pcc_scp.log 2>&1
  if [ $? -eq 0 ]; then UPLOADED=1; echo "   uploaded"; break; fi
  echo "   gagal upload (percobaan $i), jeda 25s"
  sleep 25
done
[ "$UPLOADED" = "1" ] || { echo "GAGAL upload"; cat /tmp/pcc_scp.log | grep -viE "post-quantum|store now"; exit 1; }

sleep 8
echo "== 3. Dry-run di produksi =="
sshpass -p "${PROD_PASS}" ssh ${SSH_OPTS} ${PROD_USER}@${PROD_HOST} \
  "cd ${PROD_PATH} && node fix-pcc-unit-kpi.js 2>&1" 2>&1 | grep -viE "post-quantum|store now|openssh.com"

echo ""
if [ "${1:-}" = "--apply" ]; then
  echo "== 4. Jalankan --apply =="
  sleep 8
  sshpass -p "${PROD_PASS}" ssh ${SSH_OPTS} ${PROD_USER}@${PROD_HOST} \
    "cd ${PROD_PATH} && node fix-pcc-unit-kpi.js --apply 2>&1" 2>&1 | grep -viE "post-quantum|store now|openssh.com"
else
  echo "(dry-run saja — jalankan ulang dengan --apply untuk menulis ke DB)"
fi
