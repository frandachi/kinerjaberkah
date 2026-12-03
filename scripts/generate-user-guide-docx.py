#!/usr/bin/env python3
from datetime import date
from pathlib import Path
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs' / 'User-Guide-Lengkap-Kinerja-Berkah.docx'
TODAY = date.today().strftime('%d %B %Y')

NAVY = '1E4C81'
BLUE = '2F75B5'
LIGHT = 'DDEBF7'
PALE = 'F2F6FA'
DARK = '1F2937'
GRAY = '64748B'


def set_cell_shading(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:fill'), fill)
    tcPr.append(shd)


def set_repeat_table_header(row):
    trPr = row._tr.get_or_add_trPr()
    tblHeader = OxmlElement('w:tblHeader')
    tblHeader.set(qn('w:val'), 'true')
    trPr.append(tblHeader)


def add_field(paragraph, instruction):
    begin = OxmlElement('w:fldChar'); begin.set(qn('w:fldCharType'), 'begin')
    text = OxmlElement('w:instrText'); text.set(qn('xml:space'), 'preserve'); text.text = instruction
    separate = OxmlElement('w:fldChar'); separate.set(qn('w:fldCharType'), 'separate')
    end = OxmlElement('w:fldChar'); end.set(qn('w:fldCharType'), 'end')
    paragraph._p.append(begin); paragraph._p.append(text); paragraph._p.append(separate); paragraph._p.append(end)


def add_table(doc, headers, rows, widths=None):
    table = doc.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = 'Table Grid'
    header = table.rows[0]
    set_repeat_table_header(header)
    for i, value in enumerate(headers):
        cell = header.cells[i]
        cell.text = value
        set_cell_shading(cell, NAVY)
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        for run in cell.paragraphs[0].runs:
            run.bold = True
            run.font.color.rgb = RGBColor(255, 255, 255)
    for ri, row in enumerate(rows):
        cells = table.add_row().cells
        for i, value in enumerate(row):
            cells[i].text = str(value)
            cells[i].vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
            if ri % 2:
                set_cell_shading(cells[i], PALE)
    if widths:
        for row in table.rows:
            for i, width in enumerate(widths):
                row.cells[i].width = Inches(width)
    doc.add_paragraph()
    return table


def add_bullets(doc, items):
    for item in items:
        p = doc.add_paragraph(style='List Bullet')
        p.add_run(item)


def add_numbered(doc, items):
    for item in items:
        p = doc.add_paragraph(style='List Number')
        p.add_run(item)


def add_callout(doc, label, text, fill=LIGHT):
    table = doc.add_table(rows=1, cols=1)
    table.style = 'Table Grid'
    cell = table.cell(0, 0)
    set_cell_shading(cell, fill)
    p = cell.paragraphs[0]
    r = p.add_run(label + ': ')
    r.bold = True
    p.add_run(text)
    doc.add_paragraph()


def add_heading(doc, text, level=1):
    p = doc.add_heading(text, level=level)
    p.paragraph_format.keep_with_next = True
    return p


def add_body(doc, text):
    p = doc.add_paragraph(text)
    p.paragraph_format.space_after = Pt(5)
    return p


doc = Document()
section = doc.sections[0]
section.top_margin = Inches(0.7)
section.bottom_margin = Inches(0.7)
section.left_margin = Inches(0.75)
section.right_margin = Inches(0.75)

styles = doc.styles
styles['Normal'].font.name = 'Aptos'
styles['Normal'].font.size = Pt(10)
styles['Normal'].font.color.rgb = RGBColor.from_string(DARK)
for level, size in [(1, 18), (2, 14), (3, 11.5)]:
    style = styles[f'Heading {level}']
    style.font.name = 'Aptos Display'
    style.font.size = Pt(size)
    style.font.bold = True
    style.font.color.rgb = RGBColor.from_string(NAVY if level < 3 else BLUE)

# Cover
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('BANK SUMUT')
r.bold = True
r.font.size = Pt(16)
r.font.color.rgb = RGBColor.from_string(NAVY)

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(45)
r = p.add_run('KINERJA BERKAH')
r.bold = True
r.font.size = Pt(30)
r.font.color.rgb = RGBColor.from_string(NAVY)

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('USER GUIDE LENGKAP')
r.bold = True
r.font.size = Pt(20)
r.font.color.rgb = RGBColor.from_string(BLUE)

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.add_run('Sistem Informasi KPI — Balanced Scorecard').font.size = Pt(13)

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(40)
p.add_run('Untuk Pegawai, Admin, dan Superadmin')

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(25)
p.add_run(f'Dokumen: {TODAY}\nVersi aplikasi guide: November 2026\nURL: /kinerjaberkah/')

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(55)
r = p.add_run('Dokumen Internal Divisi TI / Pengawasan')
r.italic = True
r.font.color.rgb = RGBColor.from_string(GRAY)

doc.add_page_break()

# Document control
add_heading(doc, 'Informasi Dokumen', 1)
add_table(doc, ['Item', 'Keterangan'], [
    ['Nama aplikasi', 'Kinerja Berkah'],
    ['Tujuan', 'Perencanaan, pengukuran, persetujuan, dan pelaporan KPI'],
    ['Pengguna', 'Pegawai/User, Admin, Superadmin'],
    ['Browser disarankan', 'Google Chrome, Microsoft Edge, atau Safari versi terbaru'],
    ['Lingkungan', 'Internal Bank SUMUT melalui HTTPS'],
    ['Pemilik dokumen', 'Divisi Perencanaan & Strategis / Divisi TI'],
    ['Status', 'Panduan operasional pengguna'],
])
add_callout(doc, 'Perhatian', 'Gunakan perangkat yang aman. Jangan menyimpan password atau token sesi di dokumen, email, maupun screenshot publik.')

# TOC
add_heading(doc, 'Daftar Isi', 1)
p = doc.add_paragraph()
add_field(p, 'TOC \\o "1-3" \\h \\z \\u')
add_body(doc, 'Jika daftar isi belum terbentuk otomatis di Microsoft Word, pilih seluruh dokumen, lalu tekan F9 untuk memperbarui field.')
doc.add_page_break()

# 1
add_heading(doc, '1. Pendahuluan', 1)
add_heading(doc, '1.1 Tujuan aplikasi', 2)
add_body(doc, 'Kinerja Berkah adalah aplikasi KPI Bank SUMUT berbasis Balanced Scorecard. Aplikasi mendukung pengelolaan KPI individu, KPI unit, target tahunan, persetujuan atasan, bukti realisasi, laporan, dan audit aktivitas.')
add_bullets(doc, [
    'Dashboard dan ringkasan pencapaian.',
    'KPI Individu dan pengisian realisasi bulanan.',
    'KPI Unit, konsolidasi, dan scorecard kantor.',
    'Persetujuan KPI oleh atasan langsung.',
    'Bukti realisasi dalam format PDF.',
    'Master data, HRIS, mutasi, impor, backup, dan reset sesuai hak akses.',
])
add_heading(doc, '1.2 Empat perspektif Balanced Scorecard', 2)
add_table(doc, ['Perspektif', 'Contoh fokus'], [
    ['Finansial', 'Pendapatan, laba, pertumbuhan pembiayaan, efisiensi biaya.'],
    ['Pelanggan', 'Nasabah, layanan, kepuasan, market share.'],
    ['Proses Internal', 'Operasional, risiko, kepatuhan, kualitas proses.'],
    ['Pembelajaran & Pertumbuhan', 'SDM, kompetensi, budaya, inovasi.'],
])
add_heading(doc, '1.3 Alur proses', 2)
add_numbered(doc, [
    'Superadmin/Admin menyiapkan pegawai, jabatan, unit, atasan, master KPI, periode, dan target.',
    'Pegawai mengisi realisasi bulanan pada KPI Individu dan menyimpan sebagai Draft.',
    'Pegawai mengajukan KPI setelah bobot dan realisasi memenuhi ketentuan.',
    'Atasan mereview, menyetujui, atau menolak pengajuan.',
    'Jika disetujui, KPI terkunci. Jika ditolak, pegawai memperbaiki dan mengajukan ulang.',
    'Pimpinan memantau Dashboard, Laporan, dan KPI Unit serta mengekspor data.',
])

# 2
add_heading(doc, '2. Akses dan Login', 1)
add_heading(doc, '2.1 Login', 2)
add_numbered(doc, [
    'Buka alamat aplikasi: https://[domain]/kinerjaberkah/.',
    'Masukkan Username atau NPP dan Password.',
    'Isi captcha yang ditampilkan.',
    'Klik Login. Jika MFA wajib diaktifkan, ikuti langkah registrasi authenticator atau masukkan kode 6 digit.',
])
add_heading(doc, '2.2 Logout dan ganti password', 2)
add_bullets(doc, [
    'Logout dilakukan melalui profil atau menu pengguna di header.',
    'Ganti Password memerlukan password lama dan password baru minimal 8 karakter.',
    'Password baru wajib mengandung huruf besar, huruf kecil, dan angka.',
    'Sistem dapat mengunci akun setelah percobaan login gagal berulang.',
])
add_callout(doc, 'Jika lupa password', 'Hubungi Superadmin untuk reset akun. Jangan meminta Superadmin mengirimkan password lama atau membagikan akun.')

# 3
add_heading(doc, '3. Peran dan Hak Akses', 1)
add_table(doc, ['Fitur', 'Pegawai/User', 'Admin', 'Superadmin'], [
    ['Dashboard', 'Sesuai scope sendiri/tim', 'Lintas unit sesuai kewenangan', 'Penuh'],
    ['KPI Individu', 'Milik sendiri', 'Pilih dan bantu koreksi', 'Penuh + impor'],
    ['KPI Unit/Scorecard', 'Unit terkait', 'Semua unit sesuai hak', 'Penuh'],
    ['Persetujuan KPI', 'Jika berstatus atasan', 'Ya', 'Ya'],
    ['Target Tahunan', 'Tidak', 'Ya', 'Ya'],
    ['Data Pegawai/Mutasi', 'Tidak', 'Ya', 'Ya'],
    ['Master KPI', 'Tidak', 'Edit sesuai wewenang', 'Penuh'],
    ['Pengguna dan Role', 'Tidak', 'Unit/atasan terbatas', 'Penuh'],
    ['Import/Backup/Reset', 'Tidak', 'Tidak', 'Ya'],
    ['Audit Trail', 'Tidak', 'Lihat sesuai kewenangan', 'Penuh'],
])
add_callout(doc, 'Catatan', 'Menu tambahan dapat dikontrol oleh konfigurasi role permissions. Jika tombol atau menu tidak muncul, periksa role dan hak akses terlebih dahulu.')

# 4
add_heading(doc, '4. Dashboard', 1)
add_heading(doc, '4.1 Membaca dashboard', 2)
add_bullets(doc, [
    'Ringkasan skor akhir dan pencapaian.',
    'Sebaran perspektif Finansial, Pelanggan, Proses Internal, dan Pembelajaran & Pertumbuhan.',
    'Daftar indikator dengan pencapaian rendah.',
    'Trend bulanan dan status pengajuan.',
])
add_heading(doc, '4.2 Menggunakan filter', 2)
add_numbered(doc, [
    'Pilih tahun/periode pada filter halaman.',
    'Pilih bulan tutup buku jika tersedia.',
    'Pilih unit atau jabatan sesuai kewenangan.',
    'Gunakan refresh browser atau fitur refresh dashboard jika data berubah setelah impor.',
])

# 5
add_heading(doc, '5. KPI Individu', 1)
add_heading(doc, '5.1 Membuka KPI', 2)
add_numbered(doc, [
    'Buka menu KPI Management → KPI Individu.',
    'Pilih tahun dan bulan.',
    'Cari NPP/nama jika Anda admin atau superadmin.',
    'Klik baris KPI untuk melihat detail dan mengedit realisasi.',
])
add_heading(doc, '5.2 Mengisi realisasi', 2)
add_numbered(doc, [
    'Masukkan realisasi pada bulan yang dipilih.',
    'Gunakan angka yang sesuai satuan indikator, misalnya persen harus masuk sebagai 95 bukan 0,95.',
    'Tambahkan catatan jika dibutuhkan.',
    'Unggah bukti PDF melalui File Evidence jika diwajibkan.',
    'Klik Simpan Draft untuk menyimpan tanpa mengajukan.',
])
add_heading(doc, '5.3 Menambah KPI', 2)
add_numbered(doc, [
    'Klik Tambah KPI.',
    'Isi nama KPI, perspektif, satuan, bobot, target, dan polaritas.',
    'Pilih unit dan jabatan bila tersedia.',
    'Simpan KPI dalam status Draft.',
])
add_heading(doc, '5.4 Status KPI', 2)
add_table(doc, ['Status', 'Makna', 'Dapat diedit'], [
    ['Draft', 'Sedang disusun atau disimpan', 'Pemilik sesuai hak akses'],
    ['Submitted', 'Sudah diajukan kepada atasan', 'Umumnya tidak'],
    ['Approved', 'Disetujui dan dikunci', 'Tidak; butuh buka kunci'],
    ['Rejected', 'Ditolak dengan catatan', 'Ya, lalu ajukan ulang'],
])
add_heading(doc, '5.5 Mengajukan KPI', 2)
add_numbered(doc, [
    'Pastikan total bobot mendekati atau sama dengan 100%.',
    'Pastikan realisasi sudah diisi untuk indikator yang diwajibkan.',
    'Klik Ajukan atau Submit.',
    'Verifikasi status menjadi Submitted dan pantau notifikasi/antrean atasan.',
])
add_callout(doc, 'Tidak dapat diajukan', 'Periksa bobot, data pemilik, status Approved, bulan terkunci, atau realisasi yang belum diisi.')

# 6
add_heading(doc, '6. KPI Unit dan Scorecard', 1)
add_heading(doc, '6.1 Pilihan tampilan', 2)
add_bullets(doc, [
    'KPI Unit menampilkan ranking unit dan detail scorecard.',
    'Scorecard menampilkan KPI berdasarkan unit kantor atau unit divisi.',
    'Filter tersedia untuk tipe KCK, KC, KCP, serta unit tertentu.',
])
add_heading(doc, '6.2 Membaca tabel unit', 2)
add_bullets(doc, [
    'Perspektif menunjukkan kelompok Balanced Scorecard.',
    'Target dan Realisasi menunjukkan rencana serta pencapaian aktual.',
    'Pencapaian menunjukkan persentase setelah polaritas diterapkan.',
    'Indeks menunjukkan konversi nilai 1 sampai 5.',
    'Hasil menunjukkan kontribusi bobot terhadap skor akhir.',
])
add_heading(doc, '6.3 Export scorecard', 2)
add_numbered(doc, [
    'Tampilkan unit yang diperlukan.',
    'Klik Export Excel atau Export Data.',
    'Simpan workbook pada lokasi aman.',
    'Gunakan sheet Ringkasan atau sheet unit sesuai kebutuhan.',
])

# 7
add_heading(doc, '7. Persetujuan KPI', 1)
add_heading(doc, '7.1 Meninjau pengajuan', 2)
add_numbered(doc, [
    'Buka menu KPI Management → Persetujuan KPI.',
    'Pilih tab Menunggu atau status terkait.',
    'Buka detail pegawai dan periksa target, realisasi, bobot, bukti, serta skor.',
])
add_heading(doc, '7.2 Approve atau Reject', 2)
add_numbered(doc, [
    'Approve jika data sudah benar. KPI akan dikunci untuk bulan tersebut.',
    'Reject jika perlu koreksi, lengkapi alasan penolakan agar dapat ditindaklanjuti.',
    'Gunakan aksi massal hanya setelah semua antrean diverifikasi.',
])
add_heading(doc, '7.3 Membuka kunci', 2)
add_body(doc, 'Hanya atasan atau admin/superadmin sesuai kewenangan dapat membuka kunci KPI yang sudah Approved. Setelah dibuka, status dikembalikan ke Draft/Menunggu koreksi dan pegawai dapat melakukan revisi.')

# 8
add_heading(doc, '8. File Evidence', 1)
add_numbered(doc, [
    'Buka menu Laporan & Analisis → File Evidence.',
    'Pilih KPI dan bulan yang akan dilampiri bukti.',
    'Unggah satu file PDF berukuran maksimum 1 MB.',
    'Tambahkan catatan singkat bila diperlukan.',
    'Admin dapat membuka atau menghapus bukti sesuai hak akses.',
])
add_callout(doc, 'Keamanan file', 'Pastikan bukti PDF tidak berisi data rahasia yang tidak relevan dan gunakan nama file yang jelas.')

# 9
add_heading(doc, '9. Laporan dan Analisis', 1)
add_table(doc, ['Menu', 'Fungsi'], [
    ['Laporan KPI Konsolidasi', 'Ringkasan skor bank dan unit.'],
    ['Laporan Per Unit', 'Perbandingan pencapaian antarcabang atau divisi.'],
    ['Laporan Individu', 'Detail scorecard pegawai dan bawahan sesuai scope.'],
    ['Analisis Tren', 'Pergerakan pencapaian sepanjang periode.'],
    ['Export Data', 'Unduh data atau cetak laporan sesuai hak akses.'],
])

# 10
add_heading(doc, '10. Panduan Admin', 1)
add_heading(doc, '10.1 Data Pegawai', 2)
add_numbered(doc, [
    'Buka Pengaturan Sistem → Data Pegawai.',
    'Cari NPP/nama atau filter unit dan jabatan.',
    'Tambah atau ubah Nama, NPP, unit, jabatan, dan status.',
    'Gunakan status Aktif untuk pegawai yang bertugas, dan Nonaktif/Pensiun/Keluar bila sudah tidak aktif.',
])
add_heading(doc, '10.2 Mutasi / Rotasi', 2)
add_numbered(doc, [
    'Pilih pegawai dan jenis mutasi.',
    'Masukkan tanggal efektif, unit lama, unit baru, jabatan lama, dan jabatan baru.',
    'Cantumkan nomor SK dan alasan.',
    'Simpan untuk membuat riwayat resmi.',
])
add_heading(doc, '10.3 Atasan Langsung', 2)
add_body(doc, 'Di Pengguna & Akses → Atasan Langsung, tetapkan relasi atasan–bawahan. Jika relasi salah, pengajuan tidak akan masuk ke antrean yang tepat.')
add_heading(doc, '10.4 Target Tahunan', 2)
add_numbered(doc, [
    'Buka Target Tahunan.',
    'Pilih unit, jabatan, atau KPI.',
    'Isi target tahunan dan target bulanan bila diperlukan.',
    'Simpan dan cocokkan dengan periode serta polaritas indikator.',
])
add_heading(doc, '10.5 Master KPI', 2)
add_bullets(doc, [
    'Master KPI mengatur nama, kode, perspektif, satuan, polaritas, dan bobot.',
    'Perspektif mengelompokkan indikator dalam empat perspektif BSC.',
    'Satuan & Skala menentukan format dan konversi nilai.',
    'Bobot & Parameter menentukan proporsi kontribusi KPI.',
])
add_heading(doc, '10.6 Audit Trail', 2)
add_body(doc, 'Gunakan Audit Trail untuk memeriksa login, ubah data, submit, approve, reject, unlock, upload, dan reset. Filter berdasarkan tanggal, pengguna, atau aksi.')

# 11
add_heading(doc, '11. Panduan Superadmin', 1)
add_heading(doc, '11.1 Manajemen pengguna', 2)
add_numbered(doc, [
    'Buka Pengguna & Akses → Manajemen Pengguna.',
    'Tambah pengguna dengan username, nama, NPP, role, jabatan, dan unit.',
    'Reset password jika diperlukan, kemudian instruksikan pengguna mengganti password.',
    'Nonaktifkan akun pegawai yang sudah keluar atau pensiun.',
])
add_heading(doc, '11.2 Import Excel', 2)
add_numbered(doc, [
    'Unduh template resmi.',
    'Jangan mengubah nama header atau struktur kolom.',
    'Isi data unit, jabatan, indikator, perspektif, satuan, bobot, polaritas, dan target.',
    'Unggah file dan tinjau ringkasan validasi.',
    'Konfirmasikan impor massal.',
])
add_heading(doc, '11.3 Backup dan restore', 2)
add_numbered(doc, [
    'Buka Backup & Restore.',
    'Unduh backup JSON terbaru dan simpan pada media terenkripsi atau arsip TI.',
    'Untuk restore, pilih file backup dan tinjau pratinjau sebelum konfirmasi.',
])
add_callout(doc, 'Bahaya operasional', 'Backup dan restore tidak boleh dilakukan saat pengguna sedang mengisi KPI. Lakukan pada jadwal terkontrol dan pastikan backup terbaru tersedia.')
add_heading(doc, '11.4 Reset Data KPI', 2)
add_table(doc, ['Mode', 'Efek'], [
    ['Reset Realisasi', 'Mengosongkan realisasi, actual menjadi 0, dan status kembali Draft.'],
    ['Hapus KPI Draft', 'Menghapus KPI berstatus Draft atau tanpa status.'],
    ['Hapus KPI per Unit', 'Menghapus semua KPI pada unit yang dipilih.'],
])
add_heading(doc, '11.5 Integrasi dan sinkronisasi', 2)
add_bullets(doc, [
    'Sinkronisasi HRIS dapat memperbarui pegawai, unit, jabatan, dan status akun.',
    'Pengguna baru dari HRIS memerlukan pencocokan username/NPP yang benar.',
    'Setelah sinkronisasi, cek Data Pegawai dan Atasan Langsung.',
])

# 12
add_heading(doc, '12. Rumus Perhitungan', 1)
add_heading(doc, '12.1 Pencapaian berdasarkan polaritas', 2)
add_table(doc, ['Polaritas', 'Rumus pencapaian'], [
    ['Maximize', 'Realisasi / Target × 100%'],
    ['Minimize', 'Target / Realisasi × 100%'],
    ['Faster', 'Waktu target / Waktu realisasi × 100%'],
    ['Range ±10%', 'Nilai dalam rentang 90–110% target memperoleh 100%; di luar rentang dihitung terhadap batas terdekat'],
])
add_heading(doc, '12.2 Indeks dan skor akhir', 2)
add_body(doc, 'Pencapaian dikonversi ke indeks/skor 1 sampai 5 sesuai skala polaritas dan perspektif. Kontribusi KPI dihitung dari bobot dikalikan skor. Skor akhir adalah penjumlahan kontribusi seluruh KPI pada scorecard.')
add_table(doc, ['Skor', 'Makna umum'], [
    ['1', 'Kurang'],
    ['2', 'Cukup'],
    ['3', 'Baik'],
    ['4', 'Sangat Baik'],
    ['5', 'Istimewa'],
])
add_callout(doc, 'Verifikasi', 'Untuk penilaian unit atau bank, selalu bandingkan hasil aplikasi dengan spreadsheet manual yang telah disahkan. Perbedaan data entry, satuan, target, atau polaritas harus diperiksa sebelum mengubah rumus.')

# 13
add_heading(doc, '13. Pengaturan Periode dan Workflow', 1)
add_heading(doc, '13.1 Periode & Kalender', 2)
add_bullets(doc, [
    'Tetapkan tahun aktif dan bulan tutup buku.',
    'Pastikan periode halaman konsisten dengan periode yang sedang dinilai.',
])
add_heading(doc, '13.2 Workflow Approval', 2)
add_bullets(doc, [
    'Tahap Input — pegawai mengisi draft.',
    'Tahap Review — atasan memeriksa pengajuan.',
    'Tahap Persetujuan — approved atau rejected.',
    'Tahap Finalisasi — KPI terkunci dan masuk laporan.',
])

# 14
add_heading(doc, '14. Notifikasi dan Audit', 1)
add_heading(doc, '14.1 Notifikasi', 2)
add_bullets(doc, [
    'Atasan menerima indikator adanya pengajuan menunggu persetujuan.',
    'Pegawai dapat memantau status Draft, Submitted, Approved, atau Rejected.',
])
add_heading(doc, '14.2 Audit Trail', 2)
add_bullets(doc, [
    'Gunakan untuk mencari user, aksi, tanggal, dan detail perubahan.',
    'Eksport hasil audit bila diperlukan untuk dokumentasi.',
    'Laporkan aktivitas mencurigakan kepada Superadmin/Divisi TI.',
])

# 15
add_heading(doc, '15. Integrasi HRIS', 1)
add_body(doc, 'Halaman Integrasi & API menampilkan status sinkronisasi pegawai dari gateway HRIS. Sinkronisasi dapat membuat atau memperbarui pegawai dan akun pengguna.')
add_bullets(doc, [
    'Periksa hasil sinkronisasi sebelum digunakan untuk approval.',
    'Pastikan NPP, nama, unit, jabatan, dan nama login konsisten.',
    'Catat waktu sinkronisasi terakhir.',
    'Jika ada duplikasi, koordinasikan dengan Divisi TI sebelum menghapus data.',
])

# 16
add_heading(doc, '16. Troubleshooting', 1)
add_table(doc, ['Kendala', 'Pemeriksaan/Solusi'], [
    ['Tidak bisa login', 'Periksa NPP/username, password, captcha, status akun, dan lockout.'],
    ['KPI kosong', 'Pastikan template jabatan+unit sudah dibuat atau sinkronisasi pegawai sudah selesai.'],
    ['Ajukan tidak aktif', 'Periksa total bobot, realisasi, status Approved, dan hak pemilik KPI.'],
    ['Pengajuan tidak masuk atasan', 'Periksa konfigurasi Atasan Langsung dan role.'],
    ['Bukti gagal diunggah', 'Pastikan PDF valid, maksimum 1 MB, dan ekstensi PDF.'],
    ['Tampilan lama', 'Lakukan Ctrl/Cmd + Shift + R atau clear cache lalu login ulang.'],
    ['Export gagal', 'Tampilkan data terlebih dahulu; coba browser lain; laporkan pesan error kepada TI.'],
    ['KPI Unit tidak muncul', 'Pastikan unit memiliki KPI individu pemimpin dan data realisasi tersedia.'],
])

# 17
add_heading(doc, '17. Checklist Operasional', 1)
add_heading(doc, '17.1 Awal periode/periode tahunan', 2)
add_numbered(doc, [
    'Lakukan backup data periode sebelumnya.',
    'Tetapkan periode dan tahun aktif.',
    'Perbarui data pegawai dan atasan langsung.',
    'Siapkan atau impor master KPI dan template jabatan.',
    'Tetapkan target tahunan dan target bulanan.',
    'Uji login user, admin, atasan, dan alur approve/reject.',
])
add_heading(doc, '17.2 Tutup bulan', 2)
add_numbered(doc, [
    'Pengingat pegawai mengisi realisasi sebelum tenggat.',
    'Tinjau Draft dan Submitted.',
    'Atasan melakukan approve/reject.',
    'Periksa bukti PDF dan nilai data.',
    'Ekspor laporan bulanan sebagai arsip.',
    'Cek Audit Trail untuk aktivitas penting.',
])

# 18
add_heading(doc, '18. Keamanan Pengguna', 1)
add_bullets(doc, [
    'Gunakan akun pribadi dan password kuat.',
    'Aktifkan MFA jika ditampilkan sebagai kewajiban.',
    'Logout setelah menggunakan komputer bersama.',
    'Jangan membagikan token sesi, password, atau captcha.',
    'Laporkan akun tidak aktif, akses tidak sah, atau tindakan mencurigakan.',
    'Superadmin harus membatasi hak dan memverifikasi dua kali sebelum restore/reset/import massal.',
])

# 19
add_heading(doc, '19. Glosarium', 1)
add_table(doc, ['Istilah', 'Arti'], [
    ['NPP', 'Nomor Pokok Pegawai, umumnya digunakan sebagai username.'],
    ['BSC', 'Balanced Scorecard.'],
    ['KPI', 'Key Performance Indicator.'],
    ['YTD', 'Year to Date, kumulatif sampai periode berjalan.'],
    ['Bobot', 'Proporsi KPI terhadap total scorecard.'],
    ['Polaritas', 'Arah penilaian: Maximize, Minimize, Faster, atau Range.'],
    ['Pencapaian', 'Persentase pencapaian setelah rumus polaritas.'],
    ['Indeks', 'Konversi pencapaian ke nilai skala 1–5.'],
    ['Hasil', 'Kontribusi bobot terhadap skor akhir.'],
    ['Cascading', 'Turunan KPI dari level atas ke unit atau jabatan bawah.'],
    ['MFA', 'Multi-factor authentication melalui authenticator.'],
])

# Footer on every section
for sec in doc.sections:
    footer = sec.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run('Kinerja Berkah — User Guide Lengkap  |  Dokumen Internal')
    r.font.size = Pt(8)
    r.font.color.rgb = RGBColor.from_string(GRAY)

# Header
for sec in doc.sections:
    header = sec.header
    p = header.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = p.add_run('BANK SUMUT — Kinerja Berkah')
    r.font.size = Pt(8)
    r.font.color.rgb = RGBColor.from_string(GRAY)

OUT.parent.mkdir(parents=True, exist_ok=True)
doc.save(str(OUT))
print(f'OK: {OUT} ({OUT.stat().st_size} bytes)')
