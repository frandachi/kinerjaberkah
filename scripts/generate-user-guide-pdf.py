#!/usr/bin/env python3
"""Generate docs/User-Guide-Kinerja-Berkah.pdf — panduan lengkap 3 role.

Pegawai (user) · Admin · Superadmin

Jalankan dari root repo:
  .venv-docs/bin/python scripts/generate-user-guide-pdf.py
atau:
  python3 -m venv .venv-docs && .venv-docs/bin/pip install fpdf2
  .venv-docs/bin/python scripts/generate-user-guide-pdf.py
"""
from __future__ import annotations

from datetime import date
from pathlib import Path

from fpdf import FPDF

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "User-Guide-Kinerja-Berkah.pdf"
FONT_REG = "/System/Library/Fonts/Supplemental/Arial.ttf"
FONT_BOLD = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
FONT_ITAL = "/System/Library/Fonts/Supplemental/Arial Italic.ttf"
FONT_BI = "/System/Library/Fonts/Supplemental/Arial Bold Italic.ttf"

# Fallback jika Supplemental tidak ada
for cand in (
    "/Library/Fonts/Arial Unicode.ttf",
    "/System/Library/Fonts/Supplemental/Arial Unicode.ttf",
):
    if not Path(FONT_REG).exists() and Path(cand).exists():
        FONT_REG = FONT_BOLD = FONT_ITAL = FONT_BI = cand
        break

TODAY = date.today().strftime("%d %B %Y")
APP_URL = "/kinerjaberkah/"
VERSION_NOTE = "Versi dokumen: Oktober 2026 — mencakup menu KPI Unit, export scorecard bulanan, polaritas, dan skala penilaian."


class GuidePDF(FPDF):
    def __init__(self):
        super().__init__(orientation="P", unit="mm", format="A4")
        self.set_auto_page_break(auto=True, margin=18)
        self.add_font("Body", "", FONT_REG)
        self.add_font("Body", "B", FONT_BOLD)
        self.add_font("Body", "I", FONT_ITAL)
        self.add_font("Body", "BI", FONT_BI)
        self.chapter = ""
        self._toc: list[tuple[str, int, int]] = []  # title, level, page

    def header(self):
        if self.page_no() == 1:
            return
        self.set_font("Body", "I", 8)
        self.set_text_color(100, 116, 139)
        self.cell(0, 6, "Kinerja Berkah — User Guide (Pegawai · Admin · Superadmin)", align="L")
        self.ln(2)
        self.set_draw_color(203, 213, 225)
        self.line(10, 12, 200, 12)
        self.ln(4)

    def footer(self):
        if self.page_no() == 1:
            return
        self.set_y(-14)
        self.set_draw_color(203, 213, 225)
        self.line(10, self.get_y(), 200, self.get_y())
        self.set_y(-12)
        self.set_font("Body", "", 8)
        self.set_text_color(100, 116, 139)
        self.cell(0, 8, f"Halaman {self.page_no() - 1}", align="C")

    def cover(self):
        self.add_page()
        self.set_fill_color(15, 76, 129)
        self.rect(0, 0, 210, 297, "F")
        self.set_fill_color(30, 102, 168)
        self.rect(0, 0, 210, 90, "F")
        self.set_xy(20, 40)
        self.set_font("Body", "B", 14)
        self.set_text_color(186, 230, 253)
        self.cell(0, 8, "BANK SUMUT", ln=1)
        self.set_x(20)
        self.set_font("Body", "B", 28)
        self.set_text_color(255, 255, 255)
        self.multi_cell(170, 12, "KINERJA BERKAH")
        self.set_x(20)
        self.set_font("Body", "", 12)
        self.set_text_color(226, 232, 240)
        self.multi_cell(170, 7, "Sistem Informasi KPI — Balanced Scorecard")
        self.ln(18)
        self.set_x(20)
        self.set_font("Body", "B", 18)
        self.set_text_color(255, 255, 255)
        self.cell(0, 10, "USER GUIDE", ln=1)
        self.set_x(20)
        self.set_font("Body", "", 12)
        self.set_text_color(203, 213, 225)
        self.multi_cell(
            170,
            7,
            "Panduan lengkap penggunaan aplikasi untuk:\n"
            "1. Pegawai (role User)\n"
            "2. Admin\n"
            "3. Superadmin",
        )
        self.ln(10)
        self.set_x(20)
        self.set_font("Body", "", 10)
        self.multi_cell(
            170,
            6,
            f"Tanggal: {TODAY}\n"
            f"URL aplikasi: {APP_URL}\n"
            f"{VERSION_NOTE}",
        )
        self.set_y(260)
        self.set_x(20)
        self.set_font("Body", "I", 9)
        self.set_text_color(148, 163, 184)
        self.multi_cell(
            170,
            5,
            "Dokumen internal Divisi TI / Pengawasan. "
            "Hard-refresh browser (Ctrl/Cmd + Shift + R) setelah pembaruan sistem.",
        )

    def h1(self, title: str):
        self._toc.append((title, 1, self.page_no()))
        self.chapter = title
        if self.get_y() > 250:
            self.add_page()
        self.ln(4)
        self.set_fill_color(15, 76, 129)
        self.set_text_color(255, 255, 255)
        self.set_font("Body", "B", 13)
        self.cell(0, 10, f"  {title}", ln=1, fill=True)
        self.ln(3)
        self.set_text_color(30, 41, 59)

    def h2(self, title: str):
        self._toc.append((title, 2, self.page_no()))
        if self.get_y() > 260:
            self.add_page()
        self.ln(2)
        self.set_font("Body", "B", 11)
        self.set_text_color(15, 76, 129)
        self.multi_cell(0, 6, title)
        self.set_draw_color(147, 197, 253)
        y = self.get_y()
        self.line(10, y, 200, y)
        self.ln(3)
        self.set_text_color(30, 41, 59)

    def h3(self, title: str):
        self._toc.append((title, 3, self.page_no()))
        if self.get_y() > 265:
            self.add_page()
        self.set_font("Body", "B", 10)
        self.set_text_color(51, 65, 85)
        self.multi_cell(0, 5.5, title)
        self.ln(1)
        self.set_text_color(30, 41, 59)

    def p(self, text: str):
        self.set_font("Body", "", 9.5)
        self.set_text_color(51, 65, 85)
        self.multi_cell(0, 5, text)
        self.ln(1.5)

    def tip(self, text: str):
        self._callout(text, "Tips", (224, 242, 254), (7, 89, 133))

    def warn(self, text: str):
        self._callout(text, "Perhatian", (254, 243, 199), (146, 64, 14))

    def _callout(self, text: str, label: str, bg, fg):
        if self.get_y() > 255:
            self.add_page()
        x, y = 10, self.get_y()
        w = 182
        full = f"{label}: {text}"
        self.set_font("Body", "", 9)
        # measure
        self.set_xy(14, y + 2)
        self.multi_cell(w, 4.5, full)
        h = self.get_y() - y + 2
        self.set_fill_color(*bg)
        self.set_draw_color(*fg)
        self.rect(x, y, 190, h, "DF")
        self.set_xy(14, y + 2)
        self.set_text_color(*fg)
        self.set_font("Body", "", 9)
        self.multi_cell(w, 4.5, full)
        self.set_y(y + h + 2)
        self.set_text_color(30, 41, 59)

    def bullets(self, items: list[str]):
        self.set_font("Body", "", 9.5)
        self.set_text_color(51, 65, 85)
        for it in items:
            if self.get_y() > 275:
                self.add_page()
            x = self.get_x()
            self.cell(6, 5, chr(8226))
            self.multi_cell(0, 5, it)
            self.ln(0.5)
        self.ln(1)

    def numbered(self, items: list[str]):
        self.set_font("Body", "", 9.5)
        self.set_text_color(51, 65, 85)
        for i, it in enumerate(items, 1):
            if self.get_y() > 275:
                self.add_page()
            self.cell(8, 5, f"{i}.")
            self.multi_cell(0, 5, it)
            self.ln(0.5)
        self.ln(1)

    def table(self, headers: list[str], rows: list[list[str]], col_w: list[float] | None = None):
        if self.get_y() > 240:
            self.add_page()
        n = len(headers)
        if not col_w:
            col_w = [190 / n] * n
        self.set_font("Body", "B", 8.5)
        self.set_fill_color(226, 232, 240)
        self.set_text_color(30, 41, 59)
        for i, h in enumerate(headers):
            self.cell(col_w[i], 7, h, border=1, fill=True, align="C")
        self.ln()
        self.set_font("Body", "", 8)
        self.set_text_color(51, 65, 85)
        fill = False
        for row in rows:
            # row height estimate
            lines = 1
            for i, cell in enumerate(row):
                lines = max(lines, max(1, self.get_string_width(str(cell)) // (col_w[i] - 2) + 1))
            h = max(6.5, 4.2 * lines)
            if self.get_y() + h > 280:
                self.add_page()
                self.set_font("Body", "B", 8.5)
                self.set_fill_color(226, 232, 240)
                for i, hh in enumerate(headers):
                    self.cell(col_w[i], 7, hh, border=1, fill=True, align="C")
                self.ln()
                self.set_font("Body", "", 8)
            if fill:
                self.set_fill_color(248, 250, 252)
            else:
                self.set_fill_color(255, 255, 255)
            x0, y0 = self.get_x(), self.get_y()
            for i, cell in enumerate(row):
                self.set_xy(x0 + sum(col_w[:i]), y0)
                self.multi_cell(col_w[i], 4.2, str(cell), border=0, fill=False)
            # draw borders for row
            for i in range(n):
                self.rect(x0 + sum(col_w[:i]), y0, col_w[i], h)
            self.set_xy(x0, y0 + h)
            fill = not fill
        self.ln(3)

    def formula(self, title: str, text: str):
        if self.get_y() > 260:
            self.add_page()
        y = self.get_y()
        self.set_xy(12, y + 2)
        self.set_font("Body", "B", 9)
        self.multi_cell(186, 4.5, title)
        self.set_x(12)
        self.set_font("Body", "I", 9)
        self.multi_cell(186, 4.5, text)
        h = self.get_y() - y + 2
        self.set_fill_color(248, 250, 252)
        self.set_draw_color(148, 163, 184)
        self.rect(10, y, 190, h, "DF")
        self.set_xy(12, y + 2)
        self.set_font("Body", "B", 9)
        self.set_text_color(30, 41, 59)
        self.multi_cell(186, 4.5, title)
        self.set_x(12)
        self.set_font("Body", "I", 9)
        self.set_text_color(51, 65, 85)
        self.multi_cell(186, 4.5, text)
        self.set_y(y + h + 2)


def build():
    pdf = GuidePDF()
    pdf.cover()

    # ========== DAFTAR ISI ==========
    pdf.add_page()
    pdf.h1("Daftar Isi")
    toc_items = [
        "Pendahuluan & Konsep Umum",
        "Login, Sesi, dan Keamanan",
        "Perbandingan Hak Akses 3 Role",
        "Panduan Pegawai (role User)",
        "Panduan Admin",
        "Panduan Superadmin",
        "Rumus Polarisasi, Skor & Predikat",
        "Hierarki Unit Kerja",
        "Troubleshooting & FAQ",
        "Glosarium singkat",
    ]
    pdf.numbered(toc_items)
    pdf.tip(
        "Gunakan filter peran di menu Panduan Pengguna di dalam aplikasi "
        "untuk melihat tip kontekstual. Dokumen PDF ini merangkum seluruh alur kerja secara resmi."
    )

    # ========== 1. PENDAHULUAN ==========
    pdf.add_page()
    pdf.h1("1. Pendahuluan & Konsep Umum")
    pdf.h2("1.1 Tentang Kinerja Berkah")
    pdf.p(
        "Kinerja Berkah adalah Sistem Informasi KPI Bank SUMUT berbasis Balanced Scorecard (BSC). "
        "Aplikasi dipakai untuk merencanakan, mengisi realisasi, menyetujui, dan memantau kinerja "
        "pegawai serta unit kerja (Corporate, Divisi, KCK, KC, KCP)."
    )
    pdf.bullets(
        [
            "KPI Individu — scorecard per pegawai/jabatan beserta pengisian realisasi bulanan.",
            "KPI Unit / Scorecard — kinerja unit kantor (KCK/KC/KCP), Divisi, dan Corporate.",
            "Persetujuan — atasan mereview, menyetujui, atau menolak realisasi.",
            "Laporan & Dashboard — konsolidasi, tren, ranking unit, dan ekspor data.",
            "Master Data & Administrasi — pegawai, atasan, import Excel, backup/restore (sesuai role).",
        ]
    )
    pdf.p(f"Alamat aplikasi: {APP_URL}. Disarankan browser Chrome, Edge, atau Safari versi terbaru.")

    pdf.h2("1.2 Empat perspektif Balanced Scorecard")
    pdf.table(
        ["Perspektif", "Fokus"],
        [
            ["Finansial", "Laba, pendapatan, efisiensi biaya, kualitas aset"],
            ["Pelanggan (Customer)", "Kepuasan, pertumbuhan nasabah, layanan"],
            ["Proses Internal", "Operasional, risiko, kepatuhan, proses bisnis"],
            ["Pembelajaran & Pertumbuhan", "SDM, budaya, kompetensi, inovasi"],
        ],
        [55, 135],
    )

    pdf.h2("1.3 Alur kerja ringkas (end-to-end)")
    pdf.numbered(
        [
            "Admin/Superadmin menyiapkan master KPI, template jabatan, target, dan akun pegawai.",
            "Pegawai mengisi realisasi bulanan di KPI Individu (Draft → Ajukan).",
            "Atasan mereview di Persetujuan KPI (Approve / Reject).",
            "Data yang disetujui terkunci dan masuk Dashboard, Scorecard, KPI Unit, serta Laporan.",
            "Pimpinan/Admin memantau gap, ranking unit, dan mengekspor scorecard.",
        ]
    )

    # ========== 2. LOGIN ==========
    pdf.h1("2. Login, Sesi, dan Keamanan")
    pdf.h2("2.1 Cara login")
    pdf.numbered(
        [
            "Buka URL Kinerja Berkah.",
            "Isi Username (umumnya NPP) dan Password.",
            "Jawab captcha (penjumlahan dua angka), lalu klik Login.",
            "Jika berhasil, Anda diarahkan ke Dashboard.",
        ]
    )
    pdf.bullets(
        [
            "Password salah berulang dapat mengunci akun — hubungi Superadmin.",
            "Sesi memakai token. Logout dari ikon profil di header jika selesai bekerja.",
            "Tanpa aktivitas, sistem logout otomatis (sekitar 15–30 menit).",
        ]
    )
    pdf.h2("2.2 Ganti password")
    pdf.p(
        "Buka menu Ganti Password dari profil. Password baru minimal 8 karakter, "
        "mengandung huruf besar, huruf kecil, dan angka. Masukkan password lama, password baru, dan konfirmasi."
    )
    pdf.warn(
        "Jangan bagikan akun. Jangan biarkan komputer terbuka di ruang publik. "
        "Superadmin dapat mereset password di Manajemen Pengguna jika Anda lupa."
    )

    # ========== 3. PERBANDINGAN ROLE ==========
    pdf.add_page()
    pdf.h1("3. Perbandingan Hak Akses 3 Role")
    pdf.table(
        ["Aspek", "Pegawai (User)", "Admin", "Superadmin"],
        [
            ["Fokus", "Isi & pantau KPI sendiri", "Kelola unit, approval, master", "Kendali penuh sistem"],
            ["Dashboard / Laporan", "Ya (scope sendiri/tim)", "Ya (lintas unit)", "Ya (penuh)"],
            ["KPI Individu", "Milik sendiri", "Semua pegawai", "Semua + import"],
            ["KPI Unit / Scorecard", "Ya (unit terkait)", "Ya + ranking/export", "Ya"],
            ["Persetujuan", "Jika atasan", "Ya", "Ya"],
            ["Target Tahunan", "Tidak", "Ya", "Ya"],
            ["Data Pegawai / Mutasi", "Tidak", "Ya", "Ya"],
            ["Master KPI / Perspektif", "Tidak", "Ya (edit)", "Ya (edit+hapus)"],
            ["Pengguna & Role", "Tidak", "Terbatas (unit/atasan)", "Penuh"],
            ["Import Excel / Backup / Reset", "Tidak", "Tidak*", "Ya"],
            ["File Evidence", "Upload milik sendiri", "Lihat/kelola", "Lihat/kelola"],
        ],
        [42, 48, 50, 50],
    )
    pdf.p("* Beberapa fitur administrasi khusus hanya Superadmin (Backup, Restore, Reset Data KPI, Import massal).")
    pdf.tip(
        "Menu di sidebar menyesuaikan peran. Item yang tidak diizinkan tidak ditampilkan. "
        "Role kustom di Role & Hak Akses bersifat dokumentasi wewenang; akses data tetap mengikuti "
        "peran teknis (user / admin / superadmin) dan relasi atasan–bawahan."
    )

    # ========== 4. PEGAWAI ==========
    pdf.add_page()
    pdf.h1("4. Panduan Pegawai (role User)")
    pdf.p(
        "Bagian ini untuk pegawai yang mengisi KPI individu, mengajukan realisasi ke atasan, "
        "dan memantau status serta scorecard unit (jika pemimpin unit kantor)."
    )

    pdf.h2("4.1 Menu yang tersedia untuk Pegawai")
    pdf.bullets(
        [
            "Dashboard — ringkasan skor dan perspektif sesuai data yang terlihat untuk Anda.",
            "KPI Individu — mengisi realisasi bulanan, draft, ajukan, lihat status.",
            "Scorecard / KPI Unit — pantau kinerja unit (terutama pemimpin cabang/capem).",
            "Persetujuan KPI — jika Anda atasan, review bawahan; jika bukan, pantau status pengajuan Anda.",
            "Laporan & Analisis — laporan individu/unit sesuai scope.",
            "File Evidence — unggah bukti dokumen realisasi (PDF, batas ukuran sesuai ketentuan).",
            "Notifikasi — lonceng di header untuk antrean/aktivitas.",
            "Panduan / FAQ — bantuan di dalam aplikasi.",
            "Ganti Password / Profil.",
        ]
    )

    pdf.h2("4.2 Alur kerja harian pegawai")
    pdf.numbered(
        [
            "Login dengan NPP dan password.",
            "Cek Dashboard dan lonceng notifikasi.",
            "Buka KPI Individu, pilih tahun dan bulan berjalan.",
            "Isi realisasi setiap indikator; simpan draft berkala.",
            "Pastikan total bobot KPI ≈ 100%, lalu klik Ajukan.",
            "Pantau status di KPI Individu / Persetujuan. Jika ditolak, perbaiki dan ajukan ulang.",
            "Logout jika selesai.",
        ]
    )

    pdf.h2("4.3 Mengisi realisasi di KPI Individu")
    pdf.numbered(
        [
            "Buka menu KPI Management → KPI Individu (atau menu KPI Individu).",
            "Pilih Tahun dan Bulan sesuai periode tutup buku.",
            "Klik baris KPI untuk membuka panel detail (kanan/drawer).",
            "Isi angka Realisasi bulan tersebut. Target bulanan biasanya sudah terisi dari template.",
            "Tambahkan catatan atau unggah bukti (File Evidence) jika diminta unit Anda.",
            "Klik Simpan Draft untuk menyimpan tanpa mengajukan, atau Ajukan untuk mengirim ke atasan.",
        ]
    )
    pdf.bullets(
        [
            "Total bobot seluruh KPI pada jabatan/unit harus 100% sebelum pengajuan penuh.",
            "Realisasi yang diimpor Superadmin dapat terkunci untuk role User.",
            "Setelah Disetujui, angka bulan itu terkunci kecuali dibuka ulang Admin/Superadmin.",
            "Jika ditolak, perbaiki angka lalu ajukan kembali.",
        ]
    )
    pdf.warn(
        "Tombol Ajukan tidak aktif jika belum ada realisasi, bobot belum 100%, "
        "Anda bukan pemilik data, atau bulan sudah terkunci."
    )

    pdf.h2("4.4 Status pengisian")
    pdf.table(
        ["Status", "Arti", "Bisa diedit pegawai?"],
        [
            ["Draft", "Masih dalam pengisian", "Ya"],
            ["Submitted / Menunggu", "Sudah diajukan, menunggu atasan", "Tidak (kecuali ditolak)"],
            ["Approved / Disetujui", "Terkunci untuk bulan tersebut", "Tidak"],
            ["Rejected / Ditolak", "Perlu perbaikan", "Ya, lalu ajukan ulang"],
        ],
        [50, 80, 60],
    )

    pdf.h2("4.5 Tambah KPI (jika belum ada indikator)")
    pdf.p("Pegawai dapat menambah KPI sendiri dari halaman KPI Individu jika diizinkan unit.")
    pdf.numbered(
        [
            "Buka KPI Individu.",
            "Klik tombol + Tambah KPI.",
            "Isi tipe Pegawai/Individu, unit, jabatan, perspektif, nama KPI, satuan, bobot, dan target.",
            "Jika KPI Induk (Cascading) tidak punya pilihan, isi nama KPI Induk secara manual (opsional).",
            "Simpan, lalu isi realisasi bulanan seperti biasa.",
        ]
    )
    pdf.tip("Pastikan total bobot KPI jabatan/unit mendekati 100% sebelum mengajukan.")

    pdf.h2("4.6 Scorecard & KPI Unit (khusus pemimpin unit kantor)")
    pdf.p(
        "Menu Scorecard menampilkan KPI level unit. Menu KPI Unit menampilkan scorecard unit kantor "
        "yang diambil dari KPI Individu pemimpin cabang/capem (bukan wakil/seksi)."
    )
    pdf.bullets(
        [
            "Filter tipe unit: KCK (Cabang Koordinator), KC (Kantor Cabang), KCP (Cabang Pembantu).",
            "Mode Semua Unit — tampil ranking (Skor Akhir, Status, Pencapaian); klik baris untuk detail.",
            "Mode satu unit — tabel detail: Perspektif, KPI, Satuan, Bobot, Target, Realisasi, Pencapaian, Indeks, Hasil.",
            "Bagian KPI Terendah menampilkan indikator yang belum tercapai.",
            "Export Excel menghasilkan format scorecard bulanan (Realisasi/Target/Pencapaian per bulan) seperti export KPI Individu.",
        ]
    )
    pdf.tip(
        "Pemimpin Cabang/Capem biasanya langsung melihat scorecard unitnya. "
        "Pastikan jabatan Anda terdaftar sebagai Pemimpin Cabang / Pemimpin Capem."
    )

    pdf.h2("4.7 Persetujuan — jika Anda adalah atasan")
    pdf.p(
        "Jika pegawai di bawah Anda menautkan Anda sebagai atasan langsung (supervisi), "
        "Anda akan melihat antrean di Persetujuan KPI dan notifikasi lonceng."
    )
    pdf.numbered(
        [
            "Buka Persetujuan KPI → tab Menunggu Persetujuan.",
            "Filter unit/jabatan atau cari nama.",
            "Buka detail: cek angka vs target, bukti, dan skor.",
            "Setujui untuk mengunci, atau Tolak beserta alasan.",
            "Gunakan centang massal jika banyak pengajuan serupa.",
        ]
    )

    pdf.h2("4.8 File Evidence")
    pdf.p(
        "Unggah bukti dokumen realisasi (biasanya PDF, ukuran maksimal sesuai ketentuan di layar). "
        "File terhubung ke KPI dan bulan realisasi. Admin dapat melihat daftar bukti pegawai."
    )

    pdf.h2("4.9 Laporan untuk pegawai")
    pdf.bullets(
        [
            "Laporan Individu — detail scorecard Anda (dan tim jika Anda pemimpin).",
            "Laporan Per Unit / Konsolidasi — sesuai hak lihat unit Anda.",
            "Export KPI Individu (jika tersedia di halaman) — unduh Excel/CSV/PDF scorecard bulanan.",
        ]
    )

    # ========== 5. ADMIN ==========
    pdf.add_page()
    pdf.h1("5. Panduan Admin")
    pdf.p(
        "Admin mengelola data operasional unit: pegawai, atasan, mutasi, target, master KPI, "
        "persetujuan lintas unit, serta pemantauan Scorecard/KPI Unit dan laporan."
    )

    pdf.h2("5.1 Menu khas Admin (tambahan di atas Pegawai)")
    pdf.bullets(
        [
            "Target Tahunan — menetapkan target tahunan dan rincian per bulan.",
            "Pengguna & Akses — Unit Kerja/Organisasi dan Atasan Langsung.",
            "Master KPI, Perspektif, Satuan & Skala, Bobot & Parameter.",
            "Data Pegawai — master NPP, nama, unit, jabatan, status kepegawaian.",
            "Mutasi / Rotasi Pegawai — pindah unit/jabatan dengan jejak historis.",
            "Workflow Approval, Periode & Kalender, Notifikasi, Integrasi & API (lihat), Audit Trail.",
            "KPI Individu — dapat memilih pegawai lain untuk dibantu/dikoreksi sesuai kebijakan.",
            "KPI Unit — ranking unit, detail scorecard, export Excel format individu.",
        ]
    )

    pdf.h2("5.2 Alur kerja Admin / pemimpin unit")
    pdf.numbered(
        [
            "Pastikan Data Pegawai dan Atasan Langsung sudah benar (cascading approval).",
            "Pastikan template KPI jabatan+unit tersedia (koordinasi Superadmin untuk import jika kosong).",
            "Buka lonceng / Persetujuan KPI → tab Menunggu; review dan approve/reject.",
            "Pantau Scorecard dan KPI Unit (ranking & gap KPI terendah).",
            "Tinjau Laporan Per Unit / Individu; export bila diperlukan.",
            "Kelola Mutasi ketika ada SK pindah; jaga Target Tahunan tetap mutakhir.",
            "Pantau Audit Trail untuk jejak perubahan penting.",
        ]
    )

    pdf.h2("5.3 Target Tahunan")
    pdf.numbered(
        [
            "Buka Target Tahunan.",
            "Pilih unit/jabatan atau cari nama KPI.",
            "Isi target tahunan. Untuk uang/jumlah, target bulanan dijumlahkan; untuk %/skor biasanya rata-rata atau flat.",
            "Simpan. Perubahan memengaruhi perhitungan pencapaian YTD.",
        ]
    )
    pdf.tip("Polaritas Maximize memakai awalan ≥; Minimize dan Faster memakai ≤ pada tampilan target.")

    pdf.h2("5.4 Data Pegawai")
    pdf.numbered(
        [
            "Buka Pengaturan Sistem → Data Pegawai.",
            "Cari NPP/nama, atau filter unit, jabatan, dan status.",
            "Tambah pegawai (Nama, NPP, Unit Kerja, Jabatan, Status) atau Edit data yang ada.",
            "Hapus hanya jika diizinkan (akun superadmin tidak dapat dihapus sembarangan).",
            "Export Excel untuk arsip daftar yang sedang tampil.",
        ]
    )
    pdf.table(
        ["Status", "Kegunaan"],
        [
            ["Aktif", "Pegawai masih bertugas; default data baru."],
            ["Non Aktif", "Tidak aktif tetapi belum pensiun/keluar."],
            ["Pensiun", "Sudah pensiun."],
            ["Habis Kontrak / Keluar", "Kontrak berakhir atau mengundurkan diri."],
        ],
        [55, 135],
    )
    pdf.tip(
        "Perubahan unit di form edit bersifat koreksi data. "
        "Untuk mutasi resmi (SK, tanggal efektif, jejak KPI), gunakan menu Mutasi / Rotasi Pegawai."
    )

    pdf.h2("5.5 Mutasi / Rotasi Pegawai")
    pdf.numbered(
        [
            "Pilih pegawai, isi tanggal efektif, unit baru, jabatan baru.",
            "Pilih jenis: Mutasi, Rotasi, Promosi, atau Demosi.",
            "Isi alasan, nomor SK, dan catatan bila ada.",
            "Simpan. Sistem mencatat unit/jabatan lama dan baru.",
            "Tinjau tab KPI sebelum/sesudah mutasi; batalkan jika masih memungkinkan dan salah input.",
        ]
    )
    pdf.p("Riwayat mutasi menjaga jejak skor antar unit agar laporan historis tidak tercampur penempatan baru.")

    pdf.h2("5.6 Atasan Langsung & Persetujuan")
    pdf.p(
        "Di Pengguna & Akses → tab Atasan Langsung, tentukan siapa atasan tiap pegawai. "
        "Ini menentukan antrean Persetujuan KPI."
    )
    pdf.warn("Tanpa atasan langsung yang benar, pengajuan KPI pegawai tidak sampai ke reviewer yang tepat.")
    pdf.numbered(
        [
            "Buka Persetujuan KPI → Menunggu.",
            "Filter dan buka detail pengajuan.",
            "Approve untuk mengunci bulan; Reject dengan alasan agar pegawai memperbaiki.",
            "Gunakan aksi massal bila antrean besar dan data sudah diverifikasi.",
        ]
    )

    pdf.h2("5.7 Master KPI, Perspektif, Satuan, Bobot")
    pdf.bullets(
        [
            "Master KPI — daftar indikator (kode, nama, perspektif, satuan, polaritas); dapat di-drill-down ke KPI anak.",
            "Perspektif KPI — empat perspektif BSC.",
            "Satuan & Skala — Juta Rupiah, Persen, Indeks/Skor, Jumlah, dll.",
            "Bobot & Parameter — proporsi bobot dan tabel indeks/predikat.",
            "Ubah polaritas di form KPI (Maximize, Minimize, Faster, Range) — menentukan rumus % pencapaian.",
        ]
    )
    pdf.p("Admin dapat mengedit; penghapusan master biasanya dibatasi untuk Superadmin.")

    pdf.h2("5.8 KPI Unit — ranking & export (Admin)")
    pdf.numbered(
        [
            "Buka menu KPI Unit.",
            "Pilih tipe (KCK/KC/KCP). Hindari filter Semua Tipe + Semua Unit tanpa batasan agar beban ringan.",
            "Klik Tampilkan Data — muncul ranking unit (Skor Akhir, Status, Pencapaian, KPI tercapai).",
            "Klik baris atau Detail untuk scorecard unit (tanpa kolom Objective; ada Target & Realisasi).",
            "Klik Export Excel — unduh workbook: sheet Ringkasan + sheet per unit dengan kolom bulanan Realisasi/Target/Pencapaian, YTD, Skor, Status (sama seperti export KPI Individu).",
        ]
    )

    pdf.h2("5.9 Periode & Kalender, Workflow, Audit")
    pdf.bullets(
        [
            "Periode & Kalender — tentukan tahun aktif dan bulan yang ditutup; samakan dengan periode pengisian KPI.",
            "Workflow Approval — dokumentasi alur Input → Review → Persetujuan → Finalisasi; eksekusi tetap di Persetujuan KPI.",
            "Audit Trail — jejak login, ubah data, approval; filter tanggal/pengguna/aksi; export Excel.",
            "Notifikasi — pantau antrean menunggu persetujuan.",
        ]
    )

    pdf.h2("5.10 Laporan & Export Admin")
    pdf.bullets(
        [
            "Laporan KPI Konsolidasi — skor bank/unit dan sebaran predikat.",
            "Laporan Per Unit — bandingkan cabang dan divisi.",
            "Laporan Individu — detail per pegawai; pemimpin cabang melihat tim.",
            "Analisis Tren — pergerakan pencapaian sepanjang tahun.",
            "Export Data — unduh Excel/CSV atau cetak PDF lewat dialog print (sesuai halaman).",
        ]
    )

    # ========== 6. SUPERADMIN ==========
    pdf.add_page()
    pdf.h1("6. Panduan Superadmin")
    pdf.p(
        "Superadmin memiliki kendali penuh: akun pengguna, role, import massal, backup/restore, "
        "reset data, serta seluruh kemampuan Admin. Gunakan dengan hati-hati pada lingkungan produksi."
    )

    pdf.h2("6.1 Menu khas Superadmin")
    pdf.bullets(
        [
            "Manajemen Pengguna — buat/ubah akun, username, role, tautkan ke pegawai, reset password.",
            "Role & Hak Akses — daftar role kustom dan deskripsi wewenang.",
            "Import Data (Upload Excel) — template KPI Unit / KPI Individu massal.",
            "Backup & Restore — unduh/pulihkan cadangan JSON.",
            "Reset Data KPI — mengosongkan realisasi atau menghapus KPI (berbahaya).",
            "Hapus master/KPI yang dilindungi untuk role lain.",
            "Integrasi & API / sinkronisasi HRIS (jika diaktifkan).",
        ]
    )

    pdf.h2("6.2 Manajemen Pengguna")
    pdf.numbered(
        [
            "Buka Pengguna & Akses → Manajemen Pengguna.",
            "Tambah pengguna: username/NPP, nama, role (user/admin/superadmin), tautkan ke Data Pegawai.",
            "Pastikan unit kerja dan jabatan di Data Pegawai selaras agar KPI dan approval cocok.",
            "Reset password jika user lupa; instruksikan user segera ganti password setelah login.",
            "Nonaktifkan akun pegawai yang sudah keluar/pensiun.",
        ]
    )
    pdf.warn(
        "Jangan sembarangan memberikan role Superadmin. "
        "Satu kesalahan Import/Reset dapat menimpa data KPI seluruh unit."
    )

    pdf.h2("6.3 Role & Hak Akses")
    pdf.p(
        "Kelola daftar role kustom dan deskripsi wewenang untuk dokumentasi organisasi. "
        "Akses teknis menu tetap mengacu pada role sistem: user, admin, superadmin."
    )

    pdf.h2("6.4 Import Data (Upload Excel)")
    pdf.numbered(
        [
            "Buka Administrasi → Import Data.",
            "Pilih jenis: KPI Unit (parameter) atau KPI Individu.",
            "Unduh template resmi dari halaman tersebut — jangan mengubah nama kolom header.",
            "Isi jabatan, perspektif, indikator, ukuran, bobot, target tahunan, serta realisasi/target per bulan.",
            "Pilih unit tujuan (satu, beberapa, atau seluruh KCK/KC/KCP sesuai opsi).",
            "Unggah file, periksa hasil validasi, lalu simpan. Data lama jabatan+unit yang sama biasanya ditimpa.",
        ]
    )
    pdf.tip(
        "Total bobot per jabatan sebaiknya 100%. "
        "Polaritas Maximize/Minimize dapat diisi di template atau menyesuaikan nama KPI "
        "(misalnya NPL, Cost of Fund = Minimize)."
    )

    pdf.h2("6.5 Backup & Restore")
    pdf.numbered(
        [
            "Backup: unduh file JSON ke komputer Anda; simpan di lokasi aman (drive terenkripsi/arsip TI).",
            "Restore: pilih file backup, tinjau pratinjau, lalu konfirmasi impor.",
        ]
    )
    pdf.warn(
        "Restore dapat menimpa data berjalan. Lakukan saat tidak ada pengguna yang sedang mengisi realisasi, "
        "dan simpan backup terbaru sebelum restore."
    )

    pdf.h2("6.6 Reset Data KPI")
    pdf.table(
        ["Mode", "Efek"],
        [
            ["Reset Realisasi", "Mengosongkan realisasi bulanan, actual = 0, status kembali Draft."],
            ["Hapus KPI Draft", "Menghapus baris KPI berstatus Draft/kosong."],
            ["Hapus KPI per Unit", "Menghapus seluruh KPI unit terpilih (semua status)."],
        ],
        [55, 135],
    )
    pdf.warn(
        "Ketik konfirmasi RESET sesuai petunjuk di layar. "
        "Tindakan ini tidak dapat dibatalkan kecuali Anda punya file backup."
    )

    pdf.h2("6.7 Checklist go-live / awal tahun")
    pdf.numbered(
        [
            "Backup data tahun sebelumnya.",
            "Set Periode & Kalender tahun aktif.",
            "Update Data Pegawai + Atasan Langsung.",
            "Import/generate template KPI jabatan per unit.",
            "Set Target Tahunan.",
            "Uji login 1 pegawai, 1 admin, 1 atasan (approval end-to-end).",
            "Umumkan jadwal tutup buku bulanan ke unit.",
        ]
    )

    pdf.h2("6.8 Keamanan operasional Superadmin")
    pdf.bullets(
        [
            "Gunakan password kuat dan jangan berbagi akun Superadmin.",
            "Setiap Import / Reset / Restore dicatat — cek Audit Trail setelah tindakan besar.",
            "Koordinasikan downtime singkat jika restore atau import massal besar.",
            "Setelah deploy frontend, instruksikan user hard-refresh.",
        ]
    )

    # ========== 7. RUMUS ==========
    pdf.add_page()
    pdf.h1("7. Rumus Polarisasi, Skor & Predikat")
    pdf.h2("7.1 Polarisasi (pencapaian %)")
    pdf.p("Pencapaian (%) dihitung dari Realisasi (R) dan Target (T) sesuai polaritas KPI.")
    pdf.formula("1. Maximize — semakin besar semakin baik", "Pencapaian = (Realisasi ÷ Target) × 100%")
    pdf.formula("2. Minimize — semakin kecil semakin baik", "Pencapaian = (Target ÷ Realisasi) × 100%")
    pdf.formula(
        "3. Faster — semakin cepat semakin baik",
        "Pencapaian = (Lama waktu target ÷ Lama waktu realisasi) × 100%",
    )
    pdf.formula(
        "4. Range ±10% — tidak boleh lebih dan tidak boleh kurang",
        "BB = 90% × T; BA = 110% × T. Jika BB ≤ R ≤ BA → 100%. "
        "Jika R < BB → (R ÷ BB) × 100%. Jika R > BA → (BA ÷ R) × 100%.",
    )
    pdf.p(
        "Untuk ukuran uang/jumlah, pencapaian YTD memakai jumlah realisasi bulan terisi dibagi jumlah target "
        "bulan yang sama. Untuk persen/skor, dipakai rata-rata pencapaian per bulan. "
        "Beberapa ringkasan skor membatasi kontribusi hingga 120%."
    )

    pdf.h2("7.2 Skor indeks 1–5 dan predikat")
    pdf.table(
        ["Skor", "Maximize A", "Maximize B / Minimize / Faster", "Maximize C (L&G)", "Predikat"],
        [
            ["1", "< 60%", "< 80%", "< 40%", "Kurang"],
            ["2", "60–<80%", "80–<100%", "40–<60%", "Cukup"],
            ["3", "80–<100%", "100–<110%", "60–<80%", "Baik"],
            ["4", "100–110%", "110–120%", "80–100%", "Sangat Baik"],
            ["5", "> 110%", "> 120%", "> 100%", "Istimewa"],
        ],
        [18, 38, 58, 40, 36],
    )
    pdf.bullets(
        [
            "Maximize A — Maximize selain satuan Indeks/Skor, di luar Learning & Growth.",
            "Maximize B — Maximize satuan Indeks/Skor di luar Learning & Growth.",
            "Minimize & Faster — memakai skala Maximize B.",
            "Maximize C — semua Maximize perspektif Learning & Growth (termasuk Indeks/Skor).",
        ]
    )
    pdf.p(
        "Nilai tertimbang per KPI = Bobot × Skor (bobot dalam desimal). "
        "Skor Akhir = jumlah nilai tertimbang (total bobot 100%). "
        "Skor manual (1–5) dapat diisi admin jika penilaian tidak otomatis dari %."
    )

    # ========== 8. HIERARKI ==========
    pdf.h1("8. Hierarki Unit Kerja")
    pdf.bullets(
        [
            "Corporate — Direksi.",
            "Divisi / Departemen / UKK — kantor pusat.",
            "KCK — Kantor Cabang Koordinator.",
            "KC — Kantor Cabang (termasuk Cabang Syariah).",
            "KCP — Kantor Cabang Pembantu / Capem.",
        ]
    )
    pdf.p(
        "KPI individu menempel pada kombinasi jabatan + nama unit. "
        "Template yang sama (misalnya Pemimpin Cabang Pembantu) disalin ke setiap unit Capem "
        "dengan varian kelas jabatan yang ada di master pegawai."
    )

    # ========== 9. FAQ ==========
    pdf.add_page()
    pdf.h1("9. Troubleshooting & FAQ")
    pdf.table(
        ["Kendala", "Yang dicek / solusi"],
        [
            [
                "Tidak bisa login",
                "NPP/password, captcha, akun terkunci — hubungi Superadmin.",
            ],
            [
                "KPI Individu kosong",
                "Belum ada template jabatan+unit; minta Admin/Superadmin impor/generate KPI.",
            ],
            [
                "Ajukan tidak aktif",
                "Bobot ≠ 100%, belum isi realisasi, bukan pemilik, atau bulan terkunci.",
            ],
            [
                "Angka tidak berubah setelah import",
                "Hard-refresh browser; pastikan filter unit/bulan benar.",
            ],
            [
                "Tidak muncul di antrean atasan",
                "Atasan Langsung belum di-set, atau status masih Draft.",
            ],
            [
                "Tampilan menu lama",
                "Hard-refresh (Ctrl/Cmd+Shift+R); pastikan URL berakhiran /kinerjaberkah/.",
            ],
            [
                "Export Excel gagal",
                "Pastikan data sudah ditampilkan; coba browser lain; hubungi TI jika berlanjut.",
            ],
            [
                "KPI Unit tidak muncul",
                "Pastikan ada KPI Individu pemimpin cabang/capem untuk unit tersebut.",
            ],
        ],
        [55, 135],
    )
    pdf.p(
        "Bantuan di aplikasi: menu Panduan Pengguna dan FAQ. "
        "Untuk reset akun, backup, atau impor massal, hubungi Superadmin / Divisi TI."
    )

    # ========== 10. GLOSARIUM ==========
    pdf.h1("10. Glosarium singkat")
    pdf.table(
        ["Istilah", "Arti"],
        [
            ["BSC", "Balanced Scorecard — kerangka 4 perspektif kinerja."],
            ["YTD", "Year to Date — pencapaian kumulatif hingga bulan berjalan."],
            ["Bobot", "Proporsi kepentingan KPI; total ideal 100% per scorecard."],
            ["Indeks / Skor", "Nilai 1–5 hasil konversi % pencapaian."],
            ["Hasil", "Kontribusi tertimbang = bobot × skor (atau sejenisnya di UI)."],
            ["Polaritas", "Arah penilaian: Maximize, Minimize, Faster, Range."],
            ["KCK / KC / KCP", "Cabang Koordinator / Cabang / Cabang Pembantu."],
            ["NPP", "Nomor Pokok Pegawai — biasanya username login."],
            ["PIC", "Person in Charge — pemilik KPI individu tertentu."],
            ["Cascading", "Turunan KPI dari level atas ke jabatan/unit di bawahnya."],
        ],
        [40, 150],
    )

    pdf.ln(6)
    pdf.set_font("Body", "I", 9)
    pdf.set_text_color(100, 116, 139)
    pdf.multi_cell(
        0,
        5,
        f"— Akhir dokumen —\n"
        f"Kinerja Berkah · Bank SUMUT · {TODAY}\n"
        f"Disusun untuk distribusi internal. Hubungi Divisi TI untuk pembaruan.",
    )

    OUT.parent.mkdir(parents=True, exist_ok=True)
    pdf.output(str(OUT))
    print(f"OK: {OUT} ({OUT.stat().st_size} bytes, {pdf.page_no()} pages)")


if __name__ == "__main__":
    build()
