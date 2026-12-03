#!/bin/bash
# MANUAL DEPLOYMENT INSTRUCTIONS
# Run these commands step by step:

echo "=== STEP 1: Upload script ke production ==="
sshpass -p 'V.6cx@6yRf_=S)*' scp -P 64000 \
  server/create-test-mutation-rinaldi.js \
  pasiongo@36.50.77.78:/home/pasiongo/public_html/kinerjaberkah/server/

echo ""
echo "=== STEP 2: SSH ke production dan run script ==="
sshpass -p 'V.6cx@6yRf_=S)*' ssh -p 64000 pasiongo@36.50.77.78 \
  "cd /home/pasiongo/public_html/kinerjaberkah/server && node create-test-mutation-rinaldi.js"

echo ""
echo "=== STEP 3: Verify mutation data ==="
sshpass -p 'V.6cx@6yRf_=S)*' ssh -p 64000 pasiongo@36.50.77.78 << 'ENDSSH'
cd /home/pasiongo/public_html/kinerjaberkah/server
node -e "
const mysql = require('mysql2/promise');
(async () => {
  const db = await mysql.createConnection({
    host: '127.0.0.1',
    user: 'pasiongo_kpi',
    password: 'Bp8\$n*Ag)c',
    database: 'pasiongo_kpi_corporate'
  });
  
  const [cnt] = await db.query('SELECT COUNT(*) as n FROM mutation_history WHERE status = \"active\"');
  console.log('Mutasi aktif:', cnt[0].n);
  
  await db.end();
})();
"
ENDSSH

echo ""
echo "✅ DONE! Sekarang:"
echo "1. Buka http://pasiongov.com/kinerjaberkah/kpi-individu"
echo "2. Login sebagai Rinaldi Dani"  
echo "3. Hard refresh (Ctrl+Shift+R)"
echo "4. Tabs harus muncul!"
