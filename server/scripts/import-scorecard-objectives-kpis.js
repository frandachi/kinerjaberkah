/**
 * Import Objective + Strategy Measures/KPI dari scorecard divisi.
 * Skip jika sudah ada (cek nama dinormalisasi) — tanpa duplikat.
 *
 * Usage: node scripts/import-scorecard-objectives-kpis.js
 */
require('dotenv').config();
const db = require('../db');

function norm(s) {
  return String(s || '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .replace(/^-\s*/, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/** Hapus prefix kode F1. / C1.1 / B10. di awal teks */
function stripCode(s) {
  return String(s || '')
    .trim()
    .replace(/^[A-Z]\d+(?:\.\d+)*\.?\s+/i, '')
    .replace(/^[A-Z]\d+(?:\.\d+)*\s*$/i, '')
    .trim();
}

function cleanName(s) {
  const t = stripCode(s);
  return t || String(s || '').trim();
}

const DATA = [
  {
    divisi: 'Divisi Audit Internal',
    rows: [
      { p: 'financial', o: 'Meningkatkan Kontribusi Audit Internal Dalam Menciptakan Nilai Tambah Melalui Penghematan Biaya dan Efisiensi Operasional Bank', k: [{ n: 'Cost Saving Audit', u: 'Rp (Milyar)/%' }] },
      { p: 'financial', o: 'Meningkatkan Kemampuan Audit Dalam Mengidentifikasi Potensi Kerugian Secara Dini', k: [{ n: 'Potensi Kerugian Yang Teridentifikasi dari Audit', u: 'Rp (Milyar)' }] },
      { p: 'financial', o: 'Memaksimalkan Pemulihan Kerugian Akibat Fraud', k: [{ n: 'Recovery Kerugian Akibat Fraud', u: 'Rp (Milyar)' }] },
      { p: 'customer', o: 'Mendukung Perbaikan Tingkat Kesehatan Bank', k: [{ n: 'Perbaikan Profil Risiko Operasional, Kredit dan Kepatuhan', u: 'Indeks (Composit)' }, { n: 'Perbaikan Indeks Penerapan Fungsi Audit Intern', u: 'Indeks' }] },
      { p: 'customer', o: 'Meningkatkan Relevansi dan Kualitas Rekomendasi Audit', k: [{ n: 'Acceptance Rate Rekomendasi', u: '%' }] },
      { p: 'customer', o: 'Meningkatkan Efektivitas Rekomendasi Audit', k: [{ n: 'Implementable Recommendation Rate', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'internal_process', o: 'Tindak lanjut temuan', k: [{ n: 'Follow-up Completion Rate', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Fokus Audit Pada Area Berisiko Tinggi', k: [{ n: 'High Risk Finding Identified', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Efektivitas Audit Dalam Mendeteksi Fraud', k: [{ n: 'Tingkat Deteksi Fraud Internal/Fraud Detection Rate (Proactive)', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Sekretariat Perusahaan',
    rows: [
      { p: 'financial', o: 'Mengoptimalkan Penggunaan Biaya Kegiatan Korporasi Tanpa Menurunkan Kualitas Output', k: [{ n: 'Efisiensi Biaya Kegiatan Korporasi', u: '%' }] },
      { p: 'customer', o: 'Kepuasan Pemegang Saham', k: [{ n: 'Stakeholder Trust Index', u: 'Indeks' }] },
      { p: 'customer', o: 'Menjamin Kepuasan Manajemen Terhadap Layanan Corporate Secretary', k: [{ n: 'Indeks Kepuasan Manajemen', u: 'Indeks' }] },
      { p: 'customer', o: 'Memperkuat Citra Positif Perusahaan di Publik', k: [{ n: 'Corporate Image Index', u: 'Indeks' }] },
      { p: 'customer', o: 'Meningkatkan Eksposur Media Positif', k: [{ n: 'Positive Media Sentiment', u: '%' }] },
      { p: 'customer', o: 'Keterbukaan informasi', k: [{ n: 'Public Disclosure Compliance', u: '%' }] },
      { p: 'internal_process', o: 'Followers Facebook dan Instagram (Social Media Growth)', k: [{ n: 'Pertumbuhan Followers Facebook dan Instagram Perusahaan', u: '%' }] },
      { p: 'internal_process', o: 'Memastikan penyelesaian isu reputasi secara efektif', k: [{ n: 'Issue Resolution Success Rate', u: 'Bilangan' }] },
      { p: 'internal_process', o: 'Meningkatkan Kualitas Implementasi CSR', k: [{ n: 'Nilai Realisasi CSR Bank SUMUT', u: 'Juta Rupiah' }, { n: 'Nilai Program CSR yang Mendukung RAKB', u: '%' }, { n: 'SLA Implementasi CSR', u: '%' }] },
      { p: 'internal_process', o: 'TKB Risiko Reputasi', k: [{ n: 'Reputational Risk Incident', u: 'Jumlah' }] },
      { p: 'internal_process', o: 'Ketepatan waktu laporan', k: [{ n: 'SLA Laporan Regulator', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Kepatuhan',
    rows: [
      { p: 'financial', o: 'Meminimalkan Potensi Kerugian Finansial Akibat Pelanggaran Kepatuhan', k: [{ n: 'Kerugian Akibat Ketidakpatuhan (Compliance Lost)', u: 'Rp (Rupiah)' }] },
      { p: 'financial', o: 'Efektifitas Biaya Operasional Bank', k: [{ n: 'Kerugian Akibat Denda Dari Regulator', u: 'Rp (Rupiah)' }] },
      { p: 'customer', o: 'Mendukung Perbaikan Tingkat Kesehatan Bank', k: [{ n: 'Perbaikan Profil Risiko Operasional, Kredit dan Kepatuhan', u: 'Indeks (Composit)' }, { n: 'Penerapan Fungsi Kepatuhan Bank', u: 'Indeks (Composit)' }] },
      { p: 'customer', o: 'Peningkatan Kepuasan dan Loyalitas Pelanggan', k: [{ n: 'Nilai Indeks Kepatuhan dari OJK', u: 'Indeks' }] },
      { p: 'internal_process', o: 'Meningkatkan Pemenuhan SLA Dan Standarisasi Kerja', k: [{ n: 'SLA Pengujian /Opini Kepatuhan', u: 'Hari kerja' }, { n: 'Skor Tata Kelola (Skor GCG)', u: 'Indeks' }] },
      { p: 'internal_process', o: 'Pencegahan dan Deteksi Fraud', k: [{ n: 'Jumlah Fraud yang ditemukan dalam tahun berjalan', u: 'Kasus' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Manajemen Risiko',
    rows: [
      { p: 'financial', o: 'Terjaganya Kualitas NPL', k: [{ n: 'Rasio NPL / NPF Gross Konsol', u: '%' }] },
      { p: 'financial', o: 'Cost of Credit (CoC)', k: [{ n: 'CKPN/Total Loan', u: '%' }] },
      { p: 'financial', o: 'Mitigasi Kerugian Risiko', k: [{ n: 'Expected Lost VS Actual Lost', u: '%' }] },
      { p: 'customer', o: 'Mendukung Perbaikan Tingkat Kesehatan Bank', k: [{ n: 'Perbaikan Profil Risiko Operasional, Kredit dan Kepatuhan', u: 'Indeks (Composit)' }, { n: 'Perbaikan Indeks Penerapan Fungsi Manajemen Risiko Dan Pengendalian Intern', u: 'Indeks (Composit)' }] },
      { p: 'customer', o: 'Peningkatan Kepuasan dan Loyalitas Pelanggan', k: [{ n: 'Internal Customer Satisfaction', u: 'Indeks' }] },
      { p: 'internal_process', o: 'Meningkatkan Tata Kelola', k: [{ n: 'Risk Management Maturity Score', u: 'Indeks' }] },
      { p: 'internal_process', o: 'Meningkatkan Pengelolaan Risiko Cabang', k: [{ n: 'Perbaikan Profil Risiko Cabang', u: '%' }] },
      { p: 'internal_process', o: 'Penguatan end-to-end Manajemen Risiko Kredit', k: [
        { n: 'Penguatan Loan Portfolio Guideline', u: '%' },
        { n: 'Industry Risk Rating (IRR) Per unit kantor', u: '%' },
        { n: 'Peningkatan Akurasi Scoring Model', u: '%' },
        { n: 'Ketersediaan Rating Model', u: '%' },
        { n: 'Implementasi Aplikasi Early Warning System Modul Risiko Kredit', u: '%' },
      ] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: '%' }] },
    ],
  },
  {
    divisi: 'Divisi Human Capital',
    rows: [
      { p: 'financial', o: 'Meningkatkan Produktivitas karyawan terhadap profitabilitas Bank', k: [{ n: 'EBITDA per Karyawan', u: 'Juta Rupiah' }] },
      { p: 'financial', o: 'Meningkatkan Efisiensi Biaya Rekrutmen dengan memastikan proses akuisisi talenta dilakukan secara optimal tanpa mengurangi kualitas kandidat', k: [{ n: 'Cost per Hire (CPH)', u: 'Rupiah per karyawan (Rp/org)' }] },
      { p: 'customer', o: 'Meningkatkan kepuasan internal terhadap layanan HC', k: [{ n: 'Indeks Kepuasan Karyawan Terhadap Layanan Divisi Human Capital', u: 'Indeks Survei' }] },
      { p: 'internal_process', o: 'Meningkatkan Efektivitas Pengelolaan SDM', k: [
        { n: 'Time to Fill (Kecepatan Pemenuhan)', u: 'Hari' },
        { n: 'Pencapaian Target Pegawai Baru', u: '%' },
        { n: 'Pemenuhan SLA Recruitment', u: '%' },
        { n: 'Deviasi Distribusi Beban Kerja', u: '%' },
        { n: 'Talent Pool Availability Pejabat Eksekutif', u: '%' },
      ] },
      { p: 'internal_process', o: 'Meningkatkan Pengelolaan Ketenagakerjaan Dan Hubungan Industrial Secara Efektif', k: [{ n: 'Penyelesaian Permasalahan HI', u: 'Bilangan' }] },
      { p: 'internal_process', o: 'Optimalisasi SDM dengan Alih Daya', k: [{ n: 'Efektifitas Layanan Vendor TKAD', u: 'Indeks' }] },
      { p: 'internal_process', o: 'Meningkatkan Employee Experience melalui Layanan Klaim yang Responsif', k: [{ n: 'SLA Klaim Kesehatan', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Sistem Pelatihan Dan Pengembangan Pegawai Secara Optimal', k: [
        { n: 'Return on Training Investment (ROTI) Per Event Training', u: '%' },
        { n: 'Ketersediaan Action Plan Pasca Training', u: '%' },
        { n: 'Peningkatan Kinerja Pasca Training', u: '%' },
      ] },
      { p: 'internal_process', o: 'Memastikan Seluruh Karyawan Dengan Kinerja di Bawah Standar Memiliki Rencana Perbaikan Kinerja Performance Improvement Plan (PIP)', k: [
        { n: 'Ketersediaan PIP untuk Karyawan Underperform', u: '%' },
        { n: 'PIP Yang dijalankan Sesuai Rencana', u: '%' },
        { n: 'Peningkatan Kinerja Pegawai melalui Implementasi PIP', u: '%' },
      ] },
      { p: 'internal_process', o: 'Implementasi Program HC Blueprint', k: [{ n: 'Score Pencapaian HC Blueprint', u: 'Skor (skala 1-4)' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Corporate Culture Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kualitas Lingkungan Kerja', k: [{ n: 'Employee Engagement Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Strategi dan Transformasi',
    rows: [
      { p: 'financial', o: 'Mengoptimalkan Laba Bersih dan Tingkat Pengembalian Aset Secara Konsisten', k: [{ n: 'Rasio Pengembalian Ekuitas (ROE)', u: '%' }] },
      { p: 'financial', o: 'Meningkatkan Efisiensi Operasional Melalui Pengendalian Rasio Biaya Terhadap Pendapatan', k: [{ n: 'Rasio Biaya Terhadap Pendapatan (Cost to Income Ratio / CIR)', u: '%' }] },
      { p: 'financial', o: 'Menjaga Kecukupan Modal dan Likuiditas Pada Level Yang Sehat Sesuai Ketentuan Regulator', k: [{ n: 'Rasio Kecukupan Modal (Capital Adequacy Ratio / CAR)', u: '%' }] },
      { p: 'customer', o: 'Meningkatkan Kualitas Penyampaian Laporan Keuangan Kepada Regulator Dan Pihak Ketiga Lainnya', k: [{ n: 'SLA Laporan Regulator', u: 'Indeks' }] },
      { p: 'customer', o: 'Kualitas Perencanaan Strategis', k: [{ n: 'Strategy Plan Quality Index', u: 'Survei Kualitatif' }, { n: 'SLA Penyusunan Peta Strategi Dan KPI Individu', u: '%' }] },
      { p: 'internal_process', o: 'Kontribusi Strategi terhadap Kinerja Bank', k: [{ n: 'Pencapaian Rata-Rata Nilai KPI Unit', u: 'Indeks' }] },
      { p: 'internal_process', o: 'Forecast Accuracy', k: [{ n: 'Deviasi Aktual vs Rencana RBB', u: '%' }] },
      { p: 'internal_process', o: 'Ketepatan Penyusunan RBB', k: [{ n: 'RBB Submission Timeliness', u: '%' }] },
      { p: 'internal_process', o: 'Kualitas Pengelolaan Kinerja', k: [{ n: 'KPI Accuracy Rate', u: '%' }] },
      { p: 'internal_process', o: 'Efektivitas Branch Performance Review', k: [{ n: 'Issue Resolution Rate (Branch Review)', u: '%' }] },
      { p: 'internal_process', o: 'Efektivitas SOP', k: [{ n: 'SOP Implementasi Rate', u: '%' }] },
      { p: 'internal_process', o: 'Update dan Penyempurnaan SOP', k: [{ n: 'SOP Update Completion', u: '%' }] },
      { p: 'internal_process', o: 'Realisasi Program Strategis', k: [{ n: 'Strategic Program Achievement (RBB Corporate)', u: '%' }] },
      { p: 'internal_process', o: 'Mendukung Inovasi dan Pengembangan Bisnis', k: [{ n: 'Success Rate Kajian LITBANG', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Akuntansi & Keuangan',
    rows: [
      { p: 'financial', o: 'Cost Saving Initiative Achievement', k: [{ n: 'RBB vs Realisasi Budget', u: '%' }] },
      { p: 'financial', o: 'Efektifitas Biaya Operasional Bank', k: [{ n: 'BOPO', u: '%' }, { n: 'Denda Pelaporan ke Regulator', u: 'Rp (Milyar)' }] },
      { p: 'customer', o: 'Provide Actionable Insights', k: [{ n: 'Indeks kepuasan layanan DAK', u: 'Indeks' }] },
      { p: 'customer', o: 'Ensure Unqualified Regulatory Approval', k: [{ n: 'External Audit Opinion', u: 'Opini' }] },
      { p: 'internal_process', o: 'Meningkatkan Pemenuhan Kewajiban Akuntansi Dan Pajak Sesuai Aturan Terbaru', k: [{ n: 'Kepatuhan terhadap pelaporan dan pembayaran pajak', u: '%' }] },
      { p: 'internal_process', o: 'Forecast Accuracy', k: [{ n: 'Actual vs forecast deviation', u: '%' }] },
      { p: 'internal_process', o: 'Effective accounting processes', k: [{ n: 'Automatisasi proses akuntansi dan laporan keuangan', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Tresuri',
    rows: [
      { p: 'financial', o: 'Mengoptimalkan profitabilitas bank melalui pengelolaan aset dan liabilitas', k: [{ n: 'Net Interest Margin (NIM) Tresuri', u: '%' }, { n: 'Keuntungan transaksi surat berharga', u: 'Rp' }] },
      { p: 'financial', o: 'Mengoptimalkan efisiensi pengelolaan likuiditas bank dengan cara meminimalkan biaya likuiditas dan mengurangi dana menganggur (idle liquidity)', k: [{ n: 'Funding Cost (Cost of Funds / CoF)', u: '%' }, { n: 'Asset Yield Optimization', u: '%' }] },
      { p: 'customer', o: 'Ensure Full Regulatory Compliance', k: [{ n: 'GWM Compliance Ratio', u: '%' }, { n: 'Regulatory Reporting Timeliness', u: '%' }] },
      { p: 'customer', o: 'Maintain Strong Risk Governance', k: [{ n: 'Limit Breach Occurrence (Market/Liquidity)', u: 'Jumlah kasus' }] },
      { p: 'internal_process', o: 'Ensure Liquidity Resilience', k: [{ n: 'Liquidity coverage Rasio (LCR)', u: '%' }, { n: 'Net Stable Funding Ratio (NSFR)', u: '%' }, { n: 'Cash Flow Gap Ratio', u: '%' }] },
      { p: 'internal_process', o: 'Strengthen Asset-Liability Management (ALM)', k: [{ n: 'Interest Rate Risk (ΔEVE / Capital)', u: '%' }, { n: 'Net Interest Income Sensitivity (ΔNII)', u: '%' }, { n: 'Repricing Gap Compliance', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Operasional',
    rows: [
      { p: 'financial', o: 'Efisiensi operasional', k: [{ n: 'Cost to Income Ratio (CIR)', u: '%' }] },
      { p: 'financial', o: 'Produktivitas operasional', k: [{ n: 'Denda Regulator', u: 'Rp' }] },
      { p: 'financial', o: 'Memaksimalkan pemulihan kerugian melalui asuransi', k: [{ n: 'Recovery Klaim Asuransi', u: '%' }] },
      { p: 'customer', o: 'Meningkatkan tingkat kepuasan nasabah secara berkelanjutan melalui implementasi budaya layanan (service excellence culture) yang konsisten di seluruh touchpoint bank.', k: [{ n: 'Indeks Kepuasan Pelanggan', u: 'Indeks (0-100)' }] },
      { p: 'customer', o: 'Meningkatkan Kepuasan Unit Kerja Terhadap Layanan Divisi', k: [{ n: 'Index Kualitas Layanan Divisi Operasional', u: 'Survei' }] },
      { p: 'customer', o: 'Respons layanan', k: [{ n: 'SLA Penyelesaian Issue', u: 'Hari kerja' }] },
      { p: 'customer', o: 'Standarisasi layanan', k: [{ n: 'Compliance SOP', u: '%' }] },
      { p: 'customer', o: 'Penanganan keluhan', k: [{ n: 'Complaint Resolution Rate', u: '%' }] },
      { p: 'internal_process', o: 'Menjamin transaksi settlement berjalan tepat waktu, akurat, aman, dan sesuai ketentuan regulator. (BIDANG SETTLEMENT)', k: [{ n: 'Settlement Accuracy Rate', u: '%' }] },
      { p: 'internal_process', o: 'Menjamin pengelolaan kas yang optimal, aman, efisien, dan sesuai ketentuan cash management. BIDANG KAS', k: [{ n: 'Cash Difference Ratio', u: '%' }] },
      { p: 'internal_process', o: 'Menjamin Layanan Electronic Channel Stabil, Aman, dan Memberikan Pengalaman Pengguna Yang Baik. BIDANG ELECTRONIC CHANNEL', k: [{ n: 'Penyelesaiaan Selisih Rekonsiliasi', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Credit Risk',
    rows: [
      { p: 'financial', o: 'Penyaluran Kredit/Pembiayaan Berkualitas', k: [{ n: 'Pertumbuhan O/S Kredit/Pembiayaan', u: '%' }] },
      { p: 'financial', o: 'Menjaga Biaya Risiko Kredit Tetap Optimal / Cost of Credit (CoC)', k: [{ n: 'CKPN/Total Loan', u: '%' }] },
      { p: 'financial', o: 'Meningkatkan Kualitas Aset Produktif', k: [{ n: 'Rasio NPL/ NPF Gross Konsolidasi', u: '%' }] },
      { p: 'customer', o: 'Memastikan Seluruh Proses Kredit Sesuai Kebijakan dan Prinsip kehati-hatian', k: [{ n: 'Compliance with Credit Policy Berdasarkan Hasil Audit', u: '%' }] },
      { p: 'customer', o: 'Meningkatkan Kepuasan Unit Kerja Terhadap Layanan Divisi', k: [{ n: 'Index Kualitas Layanan Divisi Credit Review', u: 'Survei' }] },
      { p: 'internal_process', o: 'Meningkatkan Ekspansi Kredit Secara Prudent', k: [{ n: 'Pertumbuhan O/S Kredit/Pembiayaan SME & Commercial', u: '%' }, { n: 'O/S Kredit Col.1 yang direalisasikan selama <1 Tahun yang Direview', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Kecepatan Proses Review Tanpa Mengurangi Kualitas', k: [{ n: 'SLA Credit Review', u: 'Hari' }] },
      { p: 'internal_process', o: 'Memastikan Model Scoring Efektif dan Reliabel', k: [{ n: 'Evaluasi dan Kalibrasi Model Credit Scoring', u: 'Jumlah' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Teknologi Informasi',
    rows: [
      { p: 'financial', o: 'Meminimalkan Kerugian Akibat Gangguan TI', k: [{ n: 'Kerugian Financial Akibat Gangguan TI Dan Denda Regulator', u: 'Rp' }] },
      { p: 'financial', o: 'Efisiensi operasional IT', k: [{ n: 'Efisiensi Pengguna Anggaran CAPEX TI', u: '%' }] },
      { p: 'customer', o: 'Meningkatkan Kepuasan Unit Kerja Terhadap Layanan Divisi', k: [{ n: 'Index Kualitas Layanan Divisi TI', u: 'Survei' }] },
      { p: 'customer', o: 'Terbangunnya Sistem Informasi & IT yang Mendukung Daya Saing Bank', k: [{ n: 'Indeks Maturity TI', u: 'Level / Indeks' }] },
      { p: 'customer', o: 'Adopsi digital', k: [{ n: 'Active Digital Users', u: '%' }] },
      { p: 'internal_process', o: 'Kehandalan Sistem Dan Jaringan', k: [{ n: 'Cybersecurity Incident', u: 'Jumlah kasus' }, { n: 'System Downtime Core Banking, Core Switching, E-Channel', u: '%' }] },
      { p: 'internal_process', o: 'Kecepatan Delivery IT', k: [{ n: 'Project Delivery on time', u: '%' }, { n: 'Tingkat Penyelesaian Ticket Help Desk', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Penyelamatan Kredit',
    rows: [
      { p: 'financial', o: 'Peningkatan pendapatan operasional lainnya', k: [{ n: 'Recovery Performance (WO, Coll. dan Lelang)', u: '%' }] },
      { p: 'customer', o: 'Terjaganya Kualitas NPL Unit Operasional', k: [{ n: 'Rasio NPL / NPF Gross', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Kualitas Penanganan Kredit Bermasalah', k: [
        { n: 'Rp Nilai Kredit Yang Direstrukturisasi', u: 'Juta Rupiah' },
        { n: 'Recovery Write-Off (WO)', u: 'Juta Rupiah' },
        { n: 'Hasil Lelang', u: 'Juta Rupiah' },
        { n: 'Successes Rate Restrukturisasi Selama 1 Tahun', u: '%' },
      ] },
      { p: 'internal_process', o: 'Collection Effectiveness Rate', k: [{ n: 'Hasil Penagihan Kredit NPL', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Umum',
    rows: [
      { p: 'financial', o: 'Mengendalikan Biaya Operasional Agar Lebih Efisien Dari Anggaran Yang Ditetapkan', k: [{ n: 'Efisiensi Biaya', u: '%' }] },
      { p: 'financial', o: 'Mengoptimalkan Pemanfaatan Aset Perusahaan', k: [{ n: 'Asset Utilization Rate', u: '%' }] },
      { p: 'financial', o: 'Mendapatkan Efisiensi Harga Dalam Proses Pengadaan', k: [{ n: 'Penurunan Harga Pengadaan', u: '%' }] },
      { p: 'customer', o: 'Meningkatkan Kepuasan Unit Kerja Terhadap Layanan Divisi Umum', k: [{ n: 'Index Kualitas Layanan Divisi Umum', u: 'Survei' }] },
      { p: 'customer', o: 'Memastikan Vendor Memberikan Layanan Sesuai Standar Kualitas', k: [{ n: 'Kualitas Kinerja Layanan Vendor', u: 'Survei' }] },
      { p: 'customer', o: 'Menjamin kecepatan respon layanan kepada unit kerja', k: [{ n: 'SLA TAT Permintaan Internal', u: '%' }] },
      { p: 'internal_process', o: 'Menjamin akurasi dan ketertiban pencatatan aset', k: [{ n: 'Asset Register Accuracy', u: '%' }] },
      { p: 'internal_process', o: 'Mempercepat Proses Pengadaan Barang/Jasa', k: [{ n: 'SLA Pengadaan', u: '%' }] },
      { p: 'internal_process', o: 'Efisiensi Biaya Operasional', k: [{ n: 'Program Efisiensi', u: '%' }, { n: 'Kajian Optimalisasi Perangkat Pendukung Gedung', u: '%' }] },
      { p: 'internal_process', o: 'Menjamin ketersediaan logistik operasional', k: [{ n: 'Terpenuhinya Kebutuhan Logistik Bank', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Kredit Konsumer',
    rows: [
      { p: 'financial', o: 'Peningkatan Pendapatan', k: [{ n: 'Pendapatan Bunga Kredit Konsumer', u: 'Rp (Milyar)' }, { n: 'Fee Base Kelolaan Kredit Konsumer', u: 'Rp (Milyar)' }] },
      { p: 'financial', o: 'Memastikan Setiap Program pemasaran Memberikan dampak nyata (value creation)', k: [{ n: 'Pencapaian Hasil Kegiatan Program Pemasaran Kredit Konsumer', u: '%' }] },
      { p: 'customer', o: 'Noa Akuisisi Kredit', k: [{ n: 'Pertumbuhan Noa Kredit Konsumer', u: 'Bilangan' }] },
      { p: 'customer', o: 'Peningkatan Kepuasan dan Loyalitas Pelanggan', k: [{ n: 'Indeks Kepuasan Pelanggan', u: 'Indeks' }] },
      { p: 'internal_process', o: 'Meningkatkan pertumbuhan outstanding kredit konsumer secara berkelanjutan untuk mendorong ekspansi bisnis dan peningkatan market share bank di segmen ritel.', k: [{ n: 'Pertumbuhan O/S Kredit Konsumer', u: '%' }] },
      { p: 'internal_process', o: 'Menjaga kualitas aset kredit konsumer dengan mengendalikan tingkat kredit bermasalah agar tetap dalam batas sehat sesuai risk appetite bank.', k: [{ n: 'Rasio NPL / NPF Gross Kredit Konsumer', u: '%' }, { n: 'O/S Kredit Col.1 yang direalisasikan selama <1 Tahun', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi SME & Commercial',
    rows: [
      { p: 'financial', o: 'Peningkatan Pendapatan', k: [{ n: 'Pendapatan Bunga Kel. Div. SME & Commercial', u: 'Rp (Milyar)' }, { n: 'Fee Base Kelolaan Div. KSME & Commercial', u: 'Juta Rupiah' }] },
      { p: 'customer', o: 'Peningkatan Kepuasan dan Loyalitas Pelanggan', k: [{ n: 'Indeks Kepuasan Pelanggan', u: 'Indeks' }, { n: 'Jumlah NOA Kredit Keloan Div. SME & Commercial', u: 'Total NOA Kredit' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyaluran Kredit/Pembiayaan Berkualitas dan Menjaga Likuiditas Bank', k: [
        { n: 'Pertumbuhan O/S Kredit SME & Commercial', u: '%' },
        { n: 'TAT Total Kredit (entry s.d putusan)', u: 'Hari' },
        { n: 'Penyaluran Kredit Ke Sektor Prioritas Daerah', u: '%' },
      ] },
      { p: 'internal_process', o: 'Meningkatkan Kualitas Aset Produktif', k: [{ n: 'Rasio NPL / NPF Gross SME & Komersil', u: '%' }, { n: 'O/S Kredit Col.1 yang direalisasikan selama < 1 Tahun', u: '%' }] },
      { p: 'internal_process', o: 'Mengurangi Risiko Keterlambatan (expired facility) Pembaharuan Kredit', k: [{ n: 'SLA Pembaharuan Kredit', u: 'Hari kerja' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Dana dan Jasa',
    rows: [
      { p: 'financial', o: 'Peningkatan Pendapatan', k: [{ n: 'Fee Based Income', u: 'Rp (Milyar)' }] },
      { p: 'financial', o: 'Memastikan Setiap program pemasaran memberikan dampak nyata (value creation)', k: [{ n: 'Pencapaian Hasil Kegiatan Program Pemasaran Dana', u: '%' }] },
      { p: 'financial', o: 'Mengendalikan Biaya Dana', k: [{ n: 'Cost of Fund', u: '%' }] },
      { p: 'customer', o: 'Peningkatan Layanan Retail dan Corporate', k: [{ n: 'NoA Akuisisi Dana Pihak Ketiga Konvensional', u: 'Jumlah (NoA)' }] },
      { p: 'customer', o: 'Peningkatan Kepuasan dan Loyalitas Pelanggan', k: [{ n: 'Indeks Kepuasan Pelanggan', u: 'Indeks' }] },
      { p: 'internal_process', o: 'Meningkatkan Jumlah Dan Kualitas Komposisi Pendanaan', k: [
        { n: 'Pertumbuhan O/S DPK Konvensional', u: '%' },
        { n: 'DPK Kelolaan Wealth Management', u: '%' },
        { n: 'CASA Ratio', u: '%' },
      ] },
      { p: 'internal_process', o: 'Membangun Keunggulan Layanan Untuk Meningkatkan Loyalitas Pelanggan', k: [
        { n: 'Aktivasi SumutNet Corporate', u: 'Jumlah' },
        { n: 'Akusisi Merchant QRIS', u: 'Jumlah' },
        { n: 'Akuisisi Agen Sumut Link', u: 'Jumlah' },
        { n: 'Aktivasi New Sumut Mobile', u: 'Jumlah (user aktif)' },
      ] },
      { p: 'internal_process', o: 'Memastikan Setiap Produk Baru memberikan dampak nyata (value creation)', k: [{ n: 'Pencapaian pemasaran produk/layanan baru', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Unit Usaha Syariah',
    rows: [
      { p: 'financial', o: 'Optimalisasi Laba dan Pertumbuhan', k: [{ n: 'Laba Bersih UUS', u: 'Rp (Milyar)' }] },
      { p: 'financial', o: 'Memastikan Setiap Program pemasaran Memberikan Dampak Nyata (value creation)', k: [{ n: 'Pencapaian Hasil Kegiatan Program Pemasaran UUS', u: '%' }] },
      { p: 'customer', o: 'Meningkatkan Kepuasan Unit Kerja Terhadap Layanan Unit Usaha Syariah', k: [{ n: 'Index Kualitas Layanan Unit Usaha Syariah', u: 'Survei' }] },
      { p: 'customer', o: 'Penguatan Dukungan Ekosistem Syariah', k: [{ n: 'Pertumbuhan NoA Syariah di Unit Layanan Syariah (Dana Dan Pembiayaan)', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Jumlah dan Kualitas Komposisi Pendanaan', k: [{ n: 'Pertumbuhan DPK Syariah', u: '%' }, { n: 'CASA Ratio', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyaluran Pembiayaan Berkualitas dan Menjaga Likuiditas Bank', k: [{ n: 'Pertumbuhan Total Pembiayaan', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Kualitas Aset Produktif', k: [{ n: 'Rasio NPF Gross', u: '%' }, { n: 'O/S Kredit Col.1 yang direalisasikan selama <1 Tahun', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Digital Banking',
    rows: [
      { p: 'financial', o: 'Meningkatkan Kontribusi Pendapatan berbasis Digital', k: [{ n: 'Fee Based Income Digital', u: '% YoY / Rp Miliar' }] },
      { p: 'financial', o: 'Mengendalikan Biaya Operasional Agar Lebih Efisien Dari Anggaran Yang Ditetapkan', k: [{ n: 'Efisiensi Biaya', u: '%' }] },
      { p: 'customer', o: 'Meningkatkan Kepuasan Unit Kerja Terhadap Layanan Divisi Digital Banking', k: [{ n: 'Index Kualitas Layanan Divisi Digital Banking', u: 'Survei' }] },
      { p: 'customer', o: 'Kepuasan Nasabah digital', k: [{ n: 'App rating / UX score M-Banking', u: 'Indeks' }] },
      { p: 'customer', o: 'Aktivasi User', k: [{ n: 'Active User Ratio', u: '%' }] },
      { p: 'customer', o: 'Akuisisi Digital', k: [{ n: 'New Digital Users', u: '%' }] },
      { p: 'internal_process', o: 'Mempercepat time-to-market produk digital banking', k: [{ n: 'SLA Time to Market fitur', u: 'Bulan' }, { n: 'SLA Penyelesaian Proses Licensing', u: '%' }] },
      { p: 'internal_process', o: 'Kepatuhan Digital', k: [{ n: 'Kepatuhan Digital', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Budaya Perusahaan',
    rows: [
      { p: 'financial', o: 'Meningkatkan produktivitas berbasis budaya', k: [{ n: 'Rp EBITDA per Karyawan', u: 'Juta Rupiah' }] },
      { p: 'customer', o: 'Meningkatkan tingkat kepuasan nasabah secara berkelanjutan melalui implementasi budaya layanan (service excellence culture) yang konsisten di seluruh touchpoint bank.', k: [{ n: 'Indeks Kepuasan Pelanggan', u: 'Indeks (0-100)' }] },
      { p: 'customer', o: 'Meningkatkan loyalitas dan advocacy nasabah melalui pengalaman layanan yang unggul sehingga nasabah bersedia merekomendasikan bank kepada pihak lain.', k: [{ n: 'Pelaksanaan Pengukuran Tingkat Loyalitas Nasabah', u: '%' }] },
      { p: 'internal_process', o: 'Customer Experience Management (UPK)', k: [{ n: 'Service improvement implementation', u: '%' }] },
      { p: 'internal_process', o: 'Perilaku etika', k: [{ n: 'Pelanggaran Kode Etik & Fraud', u: '% penurunan / jumlah kasus' }] },
      { p: 'internal_process', o: 'Meningkatkan kepuasan antar unit kerja untuk memastikan budaya kolaborasi berjalan, bukan ego sentral', k: [{ n: 'Program Internal Service Quality (ISQ)', u: '%' }] },
      { p: 'internal_process', o: 'Memastikan Bahwa Transformasi Budaya dijalankan secara nyata oleh para pemimpin di setiap lini', k: [{ n: 'Leader as Culture Architect', u: 'Indeks' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Hukum',
    rows: [
      { p: 'financial', o: 'Efektifitas Recovery', k: [{ n: 'Recovery Kredit Bermasalah Melalui Litigasi Hukum', u: 'Rp' }] },
      { p: 'financial', o: 'Mencegah Kerugian Akibat Risiko Hukum', k: [{ n: 'Kerugian Yang Bisa Dicegah Akibat Risiko Hukum (Prevented Legal Loss)', u: '%' }] },
      { p: 'customer', o: 'Peningkatan Kepuasan dan Loyalitas Pelanggan', k: [{ n: 'Tingkat Kepuasan Internal Terhadap Layanan Hukum', u: 'Indeks (Revers) Survei Indeks (skala 1-10)' }] },
      { p: 'internal_process', o: 'Meningkatkan Layanan Hukum Secara Optimal', k: [
        { n: 'Perkara Menang Tingkat Pertama', u: '%' },
        { n: 'Jumlah Potensi Sengketa Yang Berhasil dicegah', u: 'Jumlah' },
        { n: 'SLA Pemberian Opini Dan Bantuan Hukum', u: 'Hari kerja' },
      ] },
      { p: 'internal_process', o: 'Meningkatkan Kualitas Aset Produktif', k: [{ n: 'O/S Kredit Legal Opini Col.1 yang direalisasikan selama <1 Tahun', u: '%' }] },
      { p: 'internal_process', o: 'Memastikan seluruh corporate action compliant secara hukum', k: [{ n: 'Tingkat Keberhasilan Persetujuan Dokumen Korporasi', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Perlindungan Konsumen',
    rows: [
      { p: 'financial', o: 'mengendalikan dan mengefisiensikan biaya yang timbul akibat pengaduan nasabah', k: [{ n: 'Efisiensi Biaya Akibat Pengaduan', u: '%' }] },
      { p: 'customer', o: 'Meningkatkan Kepuasan Nasabah atas Penanganan Pengaduan', k: [{ n: 'Indeks Kepuasan Pelanggan Pengaduan Nasabah', u: 'Indeks (0-100)' }] },
      { p: 'customer', o: 'Menurunkan Jumlah Pengaduan Nasabah Berulang', k: [{ n: 'Repeat Complaint Rate (%)', u: '%' }] },
      { p: 'customer', o: 'Meningkatkan Kepercayaan dan Perlindungan Nasabah', k: [{ n: 'Jumlah Eskalasi Pengaduan ke Eksternal', u: 'Kasus' }] },
      { p: 'internal_process', o: 'Meningkatkan Literasi dan Awareness Perlindungan Konsumen', k: [{ n: 'Jumlah Program Edukasi Nasabah', u: 'Kegiatan' }] },
      { p: 'internal_process', o: 'Meningkatkan Kecepatan Penyelesaian Pengaduan', k: [{ n: 'SLA Penyelesaian Pengaduan (%)', u: '%' }] },
      { p: 'internal_process', o: 'Memastikan Kepatuhan terhadap Regulasi Perlindungan Konsumen', k: [
        { n: 'Kepatuhan pelaporan pengaduan ke regulator (%)', u: '%' },
        { n: 'Jumlah Temuan Audit Terkait Perlindungan Konsumen', u: 'Temuan' },
      ] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: '%' }] },
    ],
  },
  {
    divisi: 'Marketing Communication',
    rows: [
      { p: 'financial', o: 'Memastikan setiap kegiatan Markom memberikan dampak nyata (value creation)', k: [{ n: 'Pencapaian Hasil Kegiatan Markom', u: '%' }] },
      { p: 'customer', o: 'Memperkuat Citra Positif Perusahaan di Publik', k: [{ n: 'Corporate Image Index', u: 'Indeks' }] },
      { p: 'customer', o: 'Peningkatan Kepuasan dan Loyalitas Pelanggan', k: [{ n: 'Customer Acquisition (Campaign Based)', u: 'NoA' }] },
      { p: 'internal_process', o: 'Followers Facebook dan Instagram (Social Media Growth)', k: [{ n: 'Pertumbuhan Followers Akun Instagram @banksumut', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Efektifitas Akun Instagram @banksumut', k: [{ n: 'Engagement Rate Kegiatan Marketing Produk', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Memastikan seluruh materi promosi telah melalui proses approval yang benar', k: [{ n: 'Jumlah Temuan terkait alat Promosi Markom', u: 'Jumlah' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'UKK APUPPT',
    rows: [
      { p: 'financial', o: 'Minimalisasi Kerugian Akibat Risiko APU PPT', k: [{ n: 'Denda dan Sanksi dari Regulator', u: 'Jumlah kasus' }] },
      { p: 'customer', o: 'Kualitas Pelaporan ke Regulator (PPATK)', k: [{ n: 'Timeliness & Accuracy STR/LTKM Reporting', u: '%' }] },
      { p: 'customer', o: 'Kepuasan Internal Stakeholder', k: [{ n: 'Index Kualitas Layanan UKK - APUPPT', u: 'Indeks' }] },
      { p: 'internal_process', o: 'Efektivitas Monitoring Transaksi', k: [{ n: 'Suspicious Transaction Detection Rate', u: '%' }] },
      { p: 'internal_process', o: 'Kualitas Customer Due Diligence (CDD/EDD)', k: [{ n: 'CDD/EDD Completion Rate', u: '%' }] },
      { p: 'internal_process', o: 'Screening Efektivitas (Watchlist & Sanction List)', k: [{ n: 'Sanction Screening Accuracy', u: '%' }] },
      { p: 'internal_process', o: 'Menjamin Kualitas dan Keakuratan Data Nasabah', k: [{ n: 'Tingkat Update CIF', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
  {
    divisi: 'Divisi Manajemen Risiko Syariah',
    rows: [
      { p: 'financial', o: 'Terjaganya Kualitas NPL', k: [{ n: 'Rasio NPF Gross Konsol', u: '%' }] },
      { p: 'financial', o: 'Cost of Credit (CoC)', k: [{ n: 'CKPN/Total Pembiayaan', u: '%' }] },
      { p: 'financial', o: 'Mitigasi Kerugian Risiko', k: [{ n: 'Expected Lost VS Actual Lost', u: '%' }] },
      { p: 'customer', o: 'Mendukung Perbaikan Tingkat Kesehatan Bank', k: [
        { n: 'Perbaikan Profil Risiko Operasional, Pembiayaan dan Kepatuhan', u: 'Indeks (Composit)' },
        { n: 'Perbaikan Indeks Penerapan Fungsi Manajemen Risiko Dan Pengendalian Intern', u: 'Indeks (Composit)' },
      ] },
      { p: 'customer', o: 'Peningkatan Kepuasan dan Loyalitas Pelanggan', k: [{ n: 'Internal Customer Satisfaction', u: 'Indeks' }] },
      { p: 'internal_process', o: 'Meningkatkan Tata Kelola', k: [{ n: 'Risk Management Maturity Score', u: 'Indeks' }] },
      { p: 'internal_process', o: 'Meningkatkan Pengelolaan Risiko Cabang', k: [{ n: 'Perbaikan Profil Risiko Cabang', u: '%' }] },
      { p: 'internal_process', o: 'Penguatan end-to-end Manajemen Risiko Kredit', k: [
        { n: 'Penguatan Pembiayaan Portfolio Guideline', u: '%' },
        { n: 'Industry Risk Rating (IRR) Per unit kantor', u: '%' },
        { n: 'Peningkatan Akurasi Scoring Model', u: '%' },
        { n: 'Ketersediaan Rating Model', u: '%' },
        { n: 'Implementasi Aplikasi Early Warning System Modul Risiko Kredit', u: '%' },
      ] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: '%' }] },
    ],
  },
  {
    divisi: 'Divisi Audit Internal',
    rows: [
      { p: 'internal_process', o: 'Meningkatkan Efektivitas Audit Dalam Mendeteksi Fraud', k: [{ n: 'Fraud Terdeteksi Dibanding Total Fraud', u: '%' }] },
    ],
  },
  {
    divisi: 'Unit Anti Fraud',
    rows: [
      { p: 'financial', o: 'Efektivitas Pencegahan Fraud (Meminimalkan kerugian akibat fraud melalui penguatan efektivitas sistem pencegahan dan pengendalian fraud secara berkelanjutan)', k: [{ n: 'Rasio Kerugian Fraud', u: '%' }] },
      { p: 'financial', o: 'Maximize Recovery of Fraud Loss (Mengoptimalkan pemulihan kerugian fraud melalui strategi recovery yang agresif, terstruktur, dan tepat waktu)', k: [{ n: 'Fraud Recovery Rate', u: '%' }] },
      { p: 'customer', o: 'Meningkatkan Perlindungan Nasabah dari Risiko Fraud', k: [{ n: 'SLA Pengembalian Dana Nasabah', u: '%' }] },
      { p: 'customer', o: 'Menjamin Kepuasan Manajemen Terhadap Layanan Corporate Secretary', k: [{ n: 'Indeks Kepuasan Manajemen', u: 'Indeks' }] },
      { p: 'internal_process', o: 'Meningkatkan Kemampuan Deteksi Dini dan Pengendalian Terhadap Upaya Fraud Sebelum Menimbulkan Kerugian Finansial.', k: [
        { n: 'Tingkat Deteksi Fraud Internal/Fraud Detection Rate (Proactive)', u: '%' },
        { n: 'Waktu Deteksi Fraud', u: 'Hari' },
        { n: 'Waktu Penyelesaian Investigasi (Investigation Turnaround Time (TAT))', u: 'Hari' },
      ] },
      { p: 'internal_process', o: 'Meningkatkan Efektivitas Penanganan Kasus dan Pengendalian', k: [
        { n: 'False Positive Rate', u: '%' },
        { n: 'True Positive Rate / Detection Accuracy', u: '%' },
      ] },
      { p: 'internal_process', o: 'Meningkatkan Pemahaman Pegawai Terhadap Fraud', k: [{ n: 'Jumlah Program Pelaksanaan Edukasi Fraud Awareness', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: '%' }] },
    ],
  },
  {
    divisi: 'Unit Gratifikasi',
    rows: [
      { p: 'financial', o: 'Meminimalkan kerugian finansial serta dampak reputasi yang dapat timbul akibat praktik gratifikasi, sekaligus mengendalikan eksposur risiko kepatuhan dan potensi fraud.', k: [{ n: 'Nilai Kerugian dari Gratifikasi', u: '%' }] },
      { p: 'customer', o: 'Menurunkan Laporan Eksternal Terkait Pelanggaran Gratifikasi', k: [{ n: 'Jumlah Pengaduan Eksternal Terkait Gratifikasi', u: 'Jumlah Pengaduan' }] },
      { p: 'internal_process', o: 'Meningkatkan Transparansi Pelaporan Gratifikasi', k: [{ n: 'Ketepatan Waktu Pelaporan Gratifikasi', u: '%' }] },
      { p: 'internal_process', o: 'Memastikan Kepatuhan Terhadap Kebijakan Gratifikasi', k: [{ n: 'Tingkat Kepatuhan terhadap Kebijakan Gratifikasi', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Pemahaman Pegawai Terhadap Gratifikasi guna memperkuat pemahaman pegawai terhadap risiko gratifikasi', k: [{ n: 'Jumlah Program Pelaksanaan Edukasi Gratifikasi', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Divisi Sesuai Timeline', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: '%' }] },
    ],
  },
  {
    divisi: 'Unit Ketahanan Cyber',
    rows: [
      { p: 'financial', o: 'Meminimalkan Kerugian Akibat Insiden Siber', k: [{ n: 'Cyber Loss Ratio', u: '%' }] },
      { p: 'customer', o: 'Meningkatkan Kepuasan Nasabah atas Penanganan Pengaduan', k: [{ n: 'Indeks Kepuasan Pelanggan', u: 'Indeks (0-100)' }] },
      { p: 'internal_process', o: 'Governance & Risk', k: [{ n: 'Jumlah Temuan Dan Rekomendasi Keamanan Sistem', u: '%' }] },
      { p: 'internal_process', o: 'Cyber Testing', k: [{ n: 'Penetration Test Coverage', u: '%' }] },
      { p: 'internal_process', o: 'Recover', k: [{ n: 'Recovery Time Objective (RTO)', u: '%' }] },
      { p: 'internal_process', o: 'Mempercepat Deteksi Insiden Siber', k: [{ n: 'Mean Time to Detect (MTTD)', u: 'Jam' }] },
      { p: 'internal_process', o: 'Mempercepat Respon Insiden Siber', k: [{ n: 'Mean Time to Respond (MTTR)', u: 'Jam' }] },
      { p: 'internal_process', o: 'Menyelesaikan insiden Siber secara efektif', k: [{ n: 'Security Incident Siber Resolution Rate', u: '%' }] },
      { p: 'internal_process', o: 'Mengoptimalkan Kualitas Perencanaan Strategis Perusahaan', k: [{ n: 'Realisasi Program Kerja RBB Unit Ketahanan Cyber', u: '%' }] },
      { p: 'internal_process', o: 'Meningkatkan Penyelesaian Tindak Lanjut Atas Temuan Audit Secara Tepat Waktu', k: [{ n: 'Penyelesaian Tindak Lanjut Temuan Sesuai Komitmen', u: '%' }] },
      { p: 'learning_growth', o: 'Meningkatkan Penerapan Budaya Perusahaan Dalam Perilaku Kerja Karyawan', k: [{ n: 'Culture Implementation Index', u: 'Indeks' }] },
      { p: 'learning_growth', o: 'Meningkatkan Kompetensi dan Kapabilitas Karyawan Melalui Pelatihan dan Sertifikasi', k: [{ n: 'Digital Skill Index', u: 'Indeks' }] },
    ],
  },
];

async function findObjective(name, perspective, divisi) {
  const [rows] = await db.query(
    'SELECT id, name, perspective, divisi FROM objectives WHERE perspective = ?',
    [perspective]
  );
  const key = norm(name);
  const exact = rows.find((r) => norm(r.name) === key && norm(r.divisi || '') === norm(divisi || ''));
  if (exact) return exact;
  // fallback: same name+perspective any divisi (hindari double)
  return rows.find((r) => norm(r.name) === key) || null;
}

async function ensureDivisiOnObjective(obj, divisi) {
  // Kolom divisi sering sudah penuh / VARCHAR pendek — jangan append agar import tidak gagal.
  return;
}

async function findStrategy(name, perspective, objectiveId) {
  const [rows] = await db.query(
    'SELECT id, name, perspective, objective_id FROM strategies WHERE perspective = ?',
    [perspective]
  );
  const key = norm(name);
  const underObj = rows.find((r) => norm(r.name) === key && r.objective_id === objectiveId);
  if (underObj) return underObj;
  // skip global duplicate nama+perspective
  return rows.find((r) => norm(r.name) === key) || null;
}

async function main() {
  let objAdded = 0;
  let objSkipped = 0;
  let kpiAdded = 0;
  let kpiSkipped = 0;
  let seq = Date.now();

  for (const block of DATA) {
    for (const row of block.rows) {
      const objName = cleanName(row.o);
      if (!objName) continue;

      let obj = await findObjective(objName, row.p, block.divisi);
      if (obj) {
        objSkipped += 1;
        await ensureDivisiOnObjective(obj, block.divisi);
      } else {
        const id = `obj_${seq++}`;
        await db.query(
          'INSERT INTO objectives (id, name, perspective, description, divisi) VALUES (?, ?, ?, ?, ?)',
          [id, objName, row.p, '', block.divisi]
        );
        obj = { id, name: objName, perspective: row.p, divisi: block.divisi };
        objAdded += 1;
        console.log('+ OBJ', block.divisi, '|', objName.slice(0, 70));
      }

      for (const kpi of row.k || []) {
        const kpiName = cleanName(kpi.n);
        if (!kpiName) continue;
        const existing = await findStrategy(kpiName, row.p, obj.id);
        if (existing) {
          kpiSkipped += 1;
          continue;
        }
        const id = `str_${seq++}`;
        await db.query(
          'INSERT INTO strategies (id, objective_id, name, perspective, unit, description, formula) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [id, obj.id, kpiName, row.p, kpi.u || '%', '', '']
        );
        kpiAdded += 1;
        console.log('  + KPI', kpiName.slice(0, 70), `(${kpi.u || '%'})`);
      }
    }
  }

  const [oc] = await db.query('SELECT COUNT(*) c FROM objectives');
  const [sc] = await db.query('SELECT COUNT(*) c FROM strategies');
  console.log('\n=== SUMMARY ===');
  console.log({ objAdded, objSkipped, kpiAdded, kpiSkipped, objectivesTotal: oc[0].c, strategiesTotal: sc[0].c });
  try { await db.end(); } catch { /* ignore */ }
  process.exit(0);
}

main().catch(async (e) => {
  console.error(e);
  try { await db.end(); } catch { /* ignore */ }
  process.exit(1);
});
