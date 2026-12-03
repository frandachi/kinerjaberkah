#!/bin/bash
# Deploy Script: Save Improvements for KPI Realisasi/Target
# Created: 2026-09-15
# Description: Deploy enhanced logging and success confirmation for saves

set -e

echo "========================================="
echo "Deploying KPI Save Improvements"
echo "========================================="
echo ""

# Configuration
PROD_USER="amin"
PROD_HOST="berkah.proxy"
PROD_PATH="/var/www/kinerjaberkah"
BACKUP_DATE=$(date +%Y%m%d_%H%M%S)

echo "1. Creating backup on production..."
ssh ${PROD_USER}@${PROD_HOST} "cd ${PROD_PATH} && cp server/routes/kpis.js server/routes/kpis.js.backup-${BACKUP_DATE}"
echo "   ✓ Backup created: kpis.js.backup-${BACKUP_DATE}"
echo ""

echo "2. Uploading updated kpis.js..."
scp server/routes/kpis.js ${PROD_USER}@${PROD_HOST}:${PROD_PATH}/server/routes/
echo "   ✓ File uploaded"
echo ""

echo "3. Restarting application..."
ssh ${PROD_USER}@${PROD_HOST} << 'ENDSSH'
cd /var/www/kinerjaberkah

# Restart Passenger
touch tmp/restart.txt
echo "   ✓ Passenger restart triggered"

# Force kill Node process if needed
sleep 2
NODE_PID=$(ps aux | grep "NodeApp.*kinerjaberkah" | grep -v grep | awk '{print $2}' | head -1)
if [ ! -z "$NODE_PID" ]; then
  echo "   → Killing old Node process: $NODE_PID"
  kill $NODE_PID
  sleep 1
  echo "   ✓ Old process killed"
fi

# Verify new process started
sleep 3
NEW_PID=$(ps aux | grep "NodeApp.*kinerjaberkah" | grep -v grep | awk '{print $2}' | head -1)
if [ ! -z "$NEW_PID" ]; then
  echo "   ✓ New process started: $NEW_PID"
else
  echo "   ⚠ Warning: Node process not detected"
fi
ENDSSH

echo ""
echo "4. Verifying deployment..."
ssh ${PROD_USER}@${PROD_HOST} "tail -20 ${PROD_PATH}/server/logs/error.log | grep -i error || echo '   ✓ No recent errors'"
echo ""

echo "========================================="
echo "✓ Deployment Complete!"
echo "========================================="
echo ""
echo "Next Steps:"
echo "1. Test save functionality on production"
echo "2. Monitor logs: ssh ${PROD_USER}@${PROD_HOST}"
echo "   cd ${PROD_PATH}"
echo "   tail -f server/logs/access.log | grep realisasi"
echo "3. Look for success messages:"
echo "   ✓ KPI Realisasi saved successfully: ID=..."
echo ""
echo "Rollback command (if needed):"
echo "   ssh ${PROD_USER}@${PROD_HOST}"
echo "   cd ${PROD_PATH}"
echo "   cp server/routes/kpis.js.backup-${BACKUP_DATE} server/routes/kpis.js"
echo "   touch tmp/restart.txt"
echo ""
