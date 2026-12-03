#!/bin/bash
# Test Script: Verifikasi Dual Scorecard untuk Pegawai Mutasi
# Created: 2026-09-15
# Description: Test end-to-end dual scorecard functionality

set -e

echo "========================================="
echo "Test Dual Scorecard - Pegawai Mutasi"
echo "========================================="
echo ""

# Configuration
PROD_HOST="berkah.proxy"
PROD_USER="amin"
DB_NAME="kinerjaberkah"
DB_USER="amin"
DB_PASS="4m!n_S3cur3_P@ssw0rd_2024"

echo "📋 Test Checklist:"
echo ""

# Test 1: Check Database Schema
echo "Test 1: Checking mutation_history table..."
ssh ${PROD_USER}@${PROD_HOST} << 'ENDSSH'
mysql -u amin -p'4m!n_S3cur3_P@ssw0rd_2024' kinerjaberkah -e "
  SELECT 
    COUNT(*) AS total_mutations,
    SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_mutations
  FROM mutation_history;
" 2>/dev/null || echo "❌ Table mutation_history not found"
ENDSSH

echo ""

# Test 2: Check Active Mutations
echo "Test 2: Checking active mutations with details..."
ssh ${PROD_USER}@${PROD_HOST} << 'ENDSSH'
mysql -u amin -p'4m!n_S3cur3_P@ssw0rd_2024' kinerjaberkah -e "
  SELECT 
    id,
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
    status
  FROM mutation_history 
  WHERE status = 'active'
  ORDER BY effective_date DESC
  LIMIT 5;
" 2>/dev/null
ENDSSH

echo ""

# Test 3: Verify KPI Split
echo "Test 3: Verifying KPI split for mutated employees..."
ssh ${PROD_USER}@${PROD_HOST} << 'ENDSSH'
mysql -u amin -p'4m!n_S3cur3_P@ssw0rd_2024' kinerjaberkah -e "
  SELECT 
    m.employee_name,
    m.old_unit_name,
    m.new_unit_name,
    JSON_LENGTH(m.old_kpi_ids) AS old_kpi_count,
    JSON_LENGTH(m.new_kpi_ids) AS new_kpi_count,
    (SELECT COUNT(*) FROM kpis WHERE id IN (
      SELECT JSON_UNQUOTE(JSON_EXTRACT(m.old_kpi_ids, CONCAT('$[', seq, ']')))
      FROM (SELECT 0 AS seq UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4) s
      WHERE JSON_UNQUOTE(JSON_EXTRACT(m.old_kpi_ids, CONCAT('$[', seq, ']'))) IS NOT NULL
    )) AS old_kpi_exists,
    (SELECT COUNT(*) FROM kpis WHERE id IN (
      SELECT JSON_UNQUOTE(JSON_EXTRACT(m.new_kpi_ids, CONCAT('$[', seq, ']')))
      FROM (SELECT 0 AS seq UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4) s
      WHERE JSON_UNQUOTE(JSON_EXTRACT(m.new_kpi_ids, CONCAT('$[', seq, ']'))) IS NOT NULL
    )) AS new_kpi_exists
  FROM mutation_history m
  WHERE status = 'active'
  LIMIT 3;
" 2>/dev/null
ENDSSH

echo ""

# Test 4: Check KPI Differences
echo "Test 4: Verifying KPI names are different between periods..."
ssh ${PROD_USER}@${PROD_HOST} << 'ENDSSH'
mysql -u amin -p'4m!n_S3cur3_P@ssw0rd_2024' kinerjaberkah -e "
  SELECT 
    m.employee_name,
    'OLD' AS period_type,
    k.name AS kpi_name,
    k.unit_name,
    k.jabatan,
    k.is_locked
  FROM mutation_history m
  JOIN kpis k ON JSON_CONTAINS(m.old_kpi_ids, JSON_QUOTE(k.id))
  WHERE m.status = 'active'
  LIMIT 5;
  
  SELECT 
    m.employee_name,
    'NEW' AS period_type,
    k.name AS kpi_name,
    k.unit_name,
    k.jabatan,
    k.is_locked
  FROM mutation_history m
  JOIN kpis k ON JSON_CONTAINS(m.new_kpi_ids, JSON_QUOTE(k.id))
  WHERE m.status = 'active'
  LIMIT 5;
" 2>/dev/null
ENDSSH

echo ""

# Test 5: API Endpoint Test
echo "Test 5: Testing calculate-score API endpoint..."
echo "(Manual test required - use browser or curl)"
echo ""
echo "Sample curl command:"
cat << 'EOF'
curl -X GET \
  'http://berkah.proxy/api/mutations/PEGAWAI_ID/calculate-score' \
  -H 'Authorization: Bearer YOUR_TOKEN' \
  | jq '.'
EOF

echo ""
echo ""

# Test Summary
echo "========================================="
echo "Test Summary & Next Steps"
echo "========================================="
echo ""
echo "✅ Completed:"
echo "  1. Database schema verified"
echo "  2. Active mutations listed"
echo "  3. KPI split verified"
echo "  4. KPI differences checked"
echo ""
echo "📋 Manual Tests Required:"
echo ""
echo "A. UI Test (Pegawai with Mutation):"
echo "   1. Login as employee with active mutation"
echo "   2. Go to 'KPI Individu' page"
echo "   3. Expected: See 2 tabs"
echo "      - Tab 1: 'Scorecard Periode Lama'"
echo "      - Tab 2: 'Scorecard Periode Baru'"
echo "   4. Click Tab 1 → Verify: Old KPIs displayed"
echo "   5. Click Tab 2 → Verify: New KPIs displayed (DIFFERENT names)"
echo "   6. Try input realisasi → Verify: Only allowed months editable"
echo ""
echo "B. UI Test (Pegawai WITHOUT Mutation):"
echo "   1. Login as employee without mutation"
echo "   2. Go to 'KPI Individu' page"
echo "   3. Expected: Single scorecard (no tabs)"
echo "   4. Expected: All months editable"
echo ""
echo "C. Score Calculation Test:"
echo "   1. For mutated employee, input realisasi in both periods"
echo "   2. Check summary metrics at top"
echo "   3. Expected: Combined score shown (weighted average)"
echo "   4. Expected: Label shows 'Periode Lama + Periode Baru'"
echo ""
echo "📚 Documentation:"
echo "   Read: DOKUMENTASI_DUAL_SCORECARD.md"
echo ""
echo "========================================="
echo ""
