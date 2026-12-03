#!/bin/bash

PROD_HOST="36.50.77.78"
PROD_PORT="64000"
PROD_USER="pasiongo"
PROD_PASS="V.6cx@6yRf_=S)*"
PROD_PATH="/home/pasiongo/public_html/kinerjaberkah"

echo "🚀 Deploy Mutation Data ke Production Server"
echo "=============================================="
echo ""

# 1. Upload script ke production
echo "1️⃣ Uploading create-test-mutation-rinaldi.js to production..."
sshpass -p "${PROD_PASS}" scp -P ${PROD_PORT} \
  server/create-test-mutation-rinaldi.js \
  ${PROD_USER}@${PROD_HOST}:${PROD_PATH}/server/

if [ $? -eq 0 ]; then
  echo "   ✅ Script uploaded successfully"
else
  echo "   ❌ Failed to upload script"
  exit 1
fi

echo ""
echo "2️⃣ Running mutation creation script on production..."
sshpass -p "${PROD_PASS}" ssh -p ${PROD_PORT} ${PROD_USER}@${PROD_HOST} << 'ENDSSH'
cd /home/pasiongo/public_html/kinerjaberkah/server
node create-test-mutation-rinaldi.js
ENDSSH

if [ $? -eq 0 ]; then
  echo "   ✅ Mutation data created successfully"
else
  echo "   ❌ Failed to create mutation data"
  exit 1
fi

echo ""
echo "3️⃣ Verifying mutation in production DB..."
sshpass -p "${PROD_PASS}" ssh -p ${PROD_PORT} ${PROD_USER}@${PROD_HOST} << 'ENDSSH'
cd /home/pasiongo/public_html/kinerjaberkah/server
node << 'NODESCRIPT'
const mysql = require('mysql2/promise');
(async () => {
  const db = await mysql.createConnection({
    host: '127.0.0.1',
    user: 'pasiongo_kpi',
    password: 'Bp8$n*Ag)c',
    database: 'pasiongo_kpi_corporate'
  });
  
  const [muts] = await db.query("SELECT COUNT(*) as total FROM mutation_history WHERE status = 'active'");
  console.log('✅ Total mutasi aktif di production:', muts[0].total);
  
  const [rinaldi] = await db.query(`
    SELECT m.* FROM mutation_history m
    JOIN pegawai p ON m.pegawai_id = p.id
    WHERE p.name = 'Rinaldi Dani' AND m.status = 'active'
    LIMIT 1
  `);
  
  if (rinaldi[0]) {
    console.log('✅ Rinaldi Dani mutation found!');
    console.log('   Effective:', rinaldi[0].effective_date);
    console.log('   Old Period:', rinaldi[0].old_period_start, 'to', rinaldi[0].old_period_end);
    console.log('   New Period:', rinaldi[0].new_period_start, 'to', rinaldi[0].new_period_end);
  } else {
    console.log('⚠️  Rinaldi Dani mutation not found');
  }
  
  await db.end();
})().catch(err => console.error('ERROR:', err.message));
NODESCRIPT
ENDSSH

echo ""
echo "✅ DEPLOYMENT COMPLETE!"
echo ""
echo "📋 NEXT STEPS:"
echo "1. Buka: http://pasiongov.com/kinerjaberkah/kpi-individu"
echo "2. Login sebagai Rinaldi Dani"
echo "3. Hard refresh (Ctrl+Shift+R)"
echo "4. Tabs 'Periode Lama' dan 'Periode Baru' harus muncul!"
echo ""
echo "🔍 Jika tabs belum muncul, clear browser cache atau restart server:"
echo "   cd ${PROD_PATH} && touch tmp/restart.txt"
