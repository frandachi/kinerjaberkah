#!/bin/bash
# Debug: Check Mutation Data for Rinaldi Dani
# Untuk understand kenapa tab tidak muncul

set -e

echo "========================================="
echo "Debug: Mutation Data - Rinaldi Dani"
echo "========================================="
echo ""

PROD_HOST="berkah.proxy"
PROD_USER="amin"

echo "1. Checking mutation for 'Rinaldi Dani'..."
ssh ${PROD_USER}@${PROD_HOST} << 'ENDSSH'
mysql -u amin -p'4m!n_S3cur3_P@ssw0rd_2024' kinerjaberkah -e "
  SELECT 
    id,
    pegawai_id,
    employee_name,
    old_unit_name,
    old_jabatan,
    new_unit_name,
    new_jabatan,
    effective_date,
    old_period_start,
    old_period_end,
    new_period_start,
    new_period_end,
    status,
    JSON_LENGTH(old_kpi_ids) AS old_kpi_count,
    JSON_LENGTH(new_kpi_ids) AS new_kpi_count
  FROM mutation_history 
  WHERE employee_name LIKE '%Rinaldi%'
  ORDER BY effective_date DESC;
" 2>/dev/null
ENDSSH

echo ""
echo "2. Checking KPI for Rinaldi Dani..."
ssh ${PROD_USER}@${PROD_HOST} << 'ENDSSH'
mysql -u amin -p'4m!n_S3cur3_P@ssw0rd_2024' kinerjaberkah -e "
  SELECT 
    id,
    name,
    unit_name,
    jabatan,
    is_locked,
    status
  FROM kpis 
  WHERE (unit_name LIKE '%Teknologi%' OR unit_name LIKE '%Digital%')
    AND jabatan LIKE '%Rinaldi%'
  LIMIT 10;
" 2>/dev/null
ENDSSH

echo ""
echo "3. Check Users table..."
ssh ${PROD_USER}@${PROD_HOST} << 'ENDSSH'
mysql -u amin -p'4m!n_S3cur3_P@ssw0rd_2024' kinerjaberkah -e "
  SELECT 
    id,
    name,
    pegawai_id,
    unit_name,
    jabatan
  FROM users 
  WHERE name LIKE '%Rinaldi%';
" 2>/dev/null
ENDSSH

echo ""
echo "========================================="
echo "Debug completed"
echo "========================================="
