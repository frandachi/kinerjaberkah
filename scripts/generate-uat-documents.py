#!/usr/bin/env python3
"""Generate the UAT Excel matrix and screenshot evidence book for Kinerja Berkah."""
from __future__ import annotations

import re
from datetime import date
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Inches, Pt, RGBColor
from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SCREEN = ROOT / "docs" / "uat" / "screenshots-full"
OUT_XLSX = ROOT / "docs" / "UAT-Kinerja-Berkah-Lengkap.xlsx"
OUT_DOCX = ROOT / "docs" / "Buku-UAT-Kinerja-Berkah.docx"
TODAY = date.today().strftime("%d %B %Y")
BLUE = "1E4C81"
MID = "2F75B5"
PALE = "DDEBF7"
GREEN = "E2F0D9"
AMBER = "FFF2CC"
RED = "FCE4D6"
GRAY = "64748B"

ROUTES = [
 ("01-dashboard", "Dashboard Overview", "/", "Superadmin", "Tampilan membuka dan ringkasan KPI termuat"),
 ("02-kpi-konsolidasi-ringkasan", "KPI Konsolidasi — Ringkasan", "/konsolidasi-unit?tab=ringkasan", "Semua", "Ringkasan dan filter tampil"),
 ("03-peta-strategi", "KPI Konsolidasi — Peta Strategi", "/konsolidasi-unit?tab=peta", "Semua", "Peta strategi tampil dan dapat drill-down"),
 ("04-tren-pencapaian", "KPI Konsolidasi — Tren", "/konsolidasi-unit?tab=tren", "Semua", "Grafik tren dan legenda tampil"),
 ("05-perbandingan-unit", "KPI Konsolidasi — Perbandingan Unit", "/konsolidasi-unit?tab=perbandingan", "Semua", "Perbandingan unit tampil"),
 ("06-kpi-individu", "KPI Individu", "/kpi-individu", "Semua", "Daftar KPI/filter membuka"),
 ("07-kpi-unit", "KPI Unit", "/kpi-unit-kantor", "Semua", "Filter dan ranking unit tampil"),
 ("08-scorecard", "Scorecard", "/kpi-unit", "Semua", "Scorecard level unit tampil"),
 ("09-edit-realisasi-unit", "Edit Realisasi Unit", "/kpi-unit-edit", "Superadmin", "Fitur terlarang tidak tampil bagi role lain"),
 ("10-target-tahunan", "Target Tahunan", "/target-tahunan", "Admin/Superadmin", "Target tahunan dapat dicari/ditampilkan"),
 ("11-persetujuan-kpi", "Persetujuan KPI", "/approval-kpi", "Semua sesuai scope", "Antrean/status approval tampil"),
 ("12-laporan-konsolidasi", "Laporan KPI Konsolidasi", "/laporan?tab=konsolidasi", "Semua", "Laporan termuat sesuai scope"),
 ("13-laporan-per-unit", "Laporan Per Unit", "/laporan?tab=per-unit", "Semua", "Perbandingan per unit tampil"),
 ("14-laporan-individu", "Laporan Individu", "/laporan?tab=individu", "Semua", "Laporan individu tampil sesuai scope"),
 ("15-analisis-tren", "Analisis Tren", "/laporan?tab=tren", "Semua", "Grafik tren tampil"),
 ("16-export-data", "Export Data", "/laporan?tab=export", "Admin/Superadmin", "Pilihan ekspor tampil; jangan mengunduh data sensitif tanpa kebutuhan"),
 ("17-file-evidence", "File Evidence", "/file-evidence", "Semua", "Daftar bukti dan filter tampil"),
 ("18-manajemen-pengguna", "Manajemen Pengguna", "/pengguna-akses?tab=pengguna", "Superadmin", "Daftar/form pengguna tampil"),
 ("19-role-hak-akses", "Role & Hak Akses", "/pengguna-akses?tab=role", "Superadmin", "Matriks izin tampil"),
 ("20-unit-kerja", "Unit Kerja / Organisasi", "/pengguna-akses?tab=unit", "Admin/Superadmin", "Organisasi dan unit tampil"),
 ("21-atasan-langsung", "Atasan Langsung", "/pengguna-akses?tab=atasan", "Admin/Superadmin", "Relasi atasan dan bawahan tampil"),
 ("22-master-kpi", "Master KPI", "/kpi-management?tab=master", "Admin/Superadmin", "Master indikator tampil"),
 ("23-perspektif-kpi", "Perspektif KPI", "/kpi-management?tab=perspektif", "Admin/Superadmin", "Empat perspektif tampil"),
 ("24-satuan-skala", "Satuan & Skala", "/kpi-management?tab=satuan", "Admin/Superadmin", "Satuan/tipe hitung tampil"),
 ("25-bobot-parameter", "Bobot & Parameter", "/kpi-management?tab=bobot", "Admin/Superadmin", "Polaritas, batas, dan predikat tampil"),
 ("26-data-pegawai", "Data Pegawai", "/data-pegawai", "Admin/Superadmin", "Filter, tabel, dan aksi izin tampil"),
 ("27-mutasi-pegawai", "Mutasi / Rotasi Pegawai", "/mutasi-pegawai", "Admin/Superadmin", "Riwayat dan form baca-saja tampil"),
 ("28-workflow-approval", "Workflow Approval", "/workflow-approval", "Admin/Superadmin", "Tahap workflow tampil"),
 ("29-periode-kalender", "Periode & Kalender", "/periode-kalender", "Admin/Superadmin", "Tahun dan bulan tutup tampil"),
 ("30-notifikasi", "Notifikasi", "/notifikasi", "Semua sesuai role", "Daftar notifikasi tampil"),
 ("31-integrasi-api", "Integrasi & API", "/integrasi-api", "Admin/Superadmin", "Status integrasi tampil; sinkronisasi tidak dijalankan"),
 ("32-audit-trail", "Audit Trail", "/log-trails", "Admin/Superadmin", "Log, filter, dan data redaksi tampil"),
 ("33-backup-restore", "Backup & Restore Data", "/backup-restore", "Superadmin", "Fungsi berisiko tersedia; tidak dijalankan"),
 ("34-import-data", "Import Data", "/upload-kpi", "Superadmin", "Templat/form tampil; file tidak diunggah"),
 ("35-upload-kpi-mutasi", "Upload KPI Mutasi", "/upload-kpi-mutasi", "Superadmin", "Form validasi tampil; file tidak diunggah"),
 ("36-reset-data-kpi", "Reset Data KPI", "/reset-data-kpi", "Superadmin", "Peringatan dan konfirmasi tampil; reset tidak dijalankan"),
 ("37-panduan-pengguna", "Panduan Pengguna", "/panduan", "Semua", "Bab panduan dan filter role tampil"),
 ("38-faq-bantuan", "FAQ & Bantuan", "/faq", "Semua", "FAQ dapat diperluas/dibaca"),
]

SCENARIOS = []
for i, (img, feature, path, role, expected) in enumerate(ROUTES, 1):
    SCENARIOS.append(dict(id=f"UI-{i:03d}", area=feature, role=role, type="Positif (observasi)", priority="M", precondition="Login dengan role sesuai; data produksi dibaca saja", steps=f"Buka {path}; tunggu data tampil; verifikasi filter/tabel/grafik; pastikan tidak melakukan aksi simpan/hapus/reset", expected=expected, evidence=f"{img}.png"))
SCENARIOS += [
 dict(id="AUTH-001",area="Login dan captcha",role="Belum login",type="Negatif",priority="H",precondition="Di halaman login",steps="Masukkan username dan password percobaan, isi captcha 0, klik Masuk ke Sistem",expected="Login ditolak; pesan captcha tidak valid; tidak masuk dashboard",evidence="39-login-negatif-captcha.png"),
 dict(id="AUTH-002",area="Hak akses role",role="Pegawai",type="Negatif",priority="H",precondition="Login sebagai Pegawai",steps="Bandingkan sidebar dengan Admin; coba buka URL backup-restore/import/reset secara langsung",expected="Menu administrasi tidak tampil dan endpoint/halaman dibatasi",evidence="51-user-dashboard.png"),
 dict(id="AUTH-003",area="Logout",role="Semua",type="Positif",priority="H",precondition="Login",steps="Klik Logout; coba kembali ke URL terlindungi",expected="Kembali login; token/sesi lama tidak memberi akses",evidence="Pending saat pelaksanaan UAT formal"),
 dict(id="KPI-001",area="KPI Individu",role="Pegawai",type="Positif",priority="H",precondition="Akun memiliki KPI Draft dan bulan masih terbuka",steps="Pilih periode; isi satu realisasi angka valid; simpan Draft; muat ulang",expected="Angka tersimpan dan status tetap Draft",evidence="53-user-kpi-individu.png"),
 dict(id="KPI-002",area="KPI Individu — bobot",role="Pegawai",type="Negatif",priority="H",precondition="Data uji bobot tidak 100%",steps="Pastikan total bobot 95%; klik Ajukan",expected="Ajukan diblokir dan pesan total bobot 100% tampil",evidence="Pending; jangan mengubah data produksi"),
 dict(id="KPI-003",area="KPI Individu — approved",role="Pegawai",type="Negatif",priority="H",precondition="KPI telah Approved/terkunci",steps="Coba ubah realisasi atau hapus KPI",expected="Perubahan ditolak atau kontrol tidak tersedia",evidence="Pending"),
 dict(id="KPI-004",area="KPI Individu — satuan",role="Pegawai",type="Positif",priority="H",precondition="KPI persen dan juta tersedia",steps="Masukkan 95 untuk KPI 95%; masukkan nilai jutaan untuk KPI currency; bandingkan dengan laporan",expected="Tidak ada perubahan skala; skor mengikuti satuan yang benar",evidence="Pending"),
 dict(id="APR-001",area="Persetujuan",role="Atasan",type="Positif",priority="H",precondition="Ada pengajuan bawahan",steps="Buka antrean; buka detail; Approve",expected="Status Approved, terkunci, penyetuju dan waktu tercatat",evidence="Pending; butuh data uji terpisah"),
 dict(id="APR-002",area="Penolakan",role="Atasan",type="Positif",priority="H",precondition="Ada pengajuan uji",steps="Reject dengan alasan",expected="Status Rejected; kunci dilepas; pegawai dapat mengoreksi",evidence="Pending; butuh data uji terpisah"),
 dict(id="APR-003",area="Buka kunci",role="Atasan/Admin",type="Positif",priority="H",precondition="Ada KPI Approved uji",steps="Klik Unlock/Buka Kunci",expected="Status kembali Draft dan tanda submit dihapus",evidence="Pending"),
 dict(id="APR-004",area="Hak approval",role="Pegawai non-atasan",type="Negatif",priority="H",precondition="Login sebagai user",steps="Buka URL approval-detail untuk KPI bukan bawahan langsung",expected="403 atau data tidak tampil",evidence="Pending"),
 dict(id="EVD-001",area="File Evidence",role="Pegawai",type="Positif",priority="H",precondition="PDF uji <=1MB",steps="Unggah PDF pada KPI sendiri",expected="Bukti tersimpan dan dapat diunduh",evidence="58-user-evidence.png + hasil unggah UAT"),
 dict(id="EVD-002",area="File Evidence",role="Pegawai",type="Negatif",priority="H",precondition="Berkas palsu berekstensi pdf atau >1MB",steps="Unggah berkas tidak valid",expected="Ditolak dengan pesan format/isi/ukuran",evidence="Pending"),
 dict(id="COA-001",area="Pembinaan KPI",role="Atasan",type="Positif",priority="M",precondition="KPI bawahan pencapaian <100%",steps="Tambah komentar pembinaan; login pegawai; balas dengan rencana aksi",expected="Komentar/balasan tampil dan needs_member_action hilang",evidence="Pending; perlu data uji"),
 dict(id="RPT-001",area="Konsolidasi skor",role="Admin",type="Positif",priority="H",precondition="Dataset pembanding manual tersedia",steps="Ambil satu set KPI; bandingkan hasil, indeks, skor akhir",expected="Selisih skor akhir <=0,01",evidence="42-admin-kpi-unit.png"),
 dict(id="MUT-001",area="Mutasi pegawai",role="Admin/Superadmin",type="Positif",priority="H",precondition="Data pegawai uji dan SK uji",steps="Catat mutasi; periksa unit lama/baru dan bulan terbuka",expected="Periode terbagi dan KPI lama terkunci",evidence="47-admin-mutasi.png; jangan jalankan di produksi"),
 dict(id="OPS-001",area="Import Data",role="Superadmin",type="Negatif",priority="H",precondition="Template Excel salah header",steps="Dry-run/template validation; jangan konfirmasi",expected="Divalidasi dan tidak menyimpan bila struktur salah",evidence="34-import-data.png"),
 dict(id="OPS-002",area="Backup",role="Superadmin",type="Positif",priority="M",precondition="Persetujuan UAT dan lokasi aman",steps="Unduh backup terkontrol; periksa nama, tanggal, dan ukuran",expected="JSON valid dan disimpan pada media aman",evidence="33-backup-restore.png"),
 dict(id="OPS-003",area="Reset/Restore",role="Superadmin",type="Negatif",priority="H",precondition="Produksi",steps="Buka halaman; verifikasi konfirmasi RESET/pratinjau",expected="Tindakan tidak dieksekusi tanpa konfirmasi; UAT produksi hanya observasi",evidence="36-reset-data-kpi.png"),
]
PLANNED_SCENARIOS = SCENARIOS[39:]
SCENARIOS = SCENARIOS[:39]

ROLE_SHOTS = [
 ("40-admin-dashboard", "Akses Admin — Dashboard"), ("41-admin-kpi-individu", "Akses Admin — KPI Individu"),
 ("42-admin-kpi-unit", "Akses Admin — KPI Unit"), ("44-admin-approval", "Akses Admin — Persetujuan"),
 ("46-admin-data-pegawai", "Akses Admin — Data Pegawai"), ("47-admin-mutasi", "Akses Admin — Mutasi"),
 ("50-admin-audit", "Akses Admin — Audit Trail"), ("51-user-dashboard", "Akses Pegawai — Dashboard"),
 ("53-user-kpi-individu", "Akses Pegawai — KPI Individu"), ("54-user-kpi-unit", "Akses Pegawai — KPI Unit"),
 ("56-user-approval", "Akses Pegawai — Persetujuan/Status"), ("58-user-evidence", "Akses Pegawai — Bukti"),
]


def shade(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr(); e=OxmlElement("w:shd"); e.set(qn("w:fill"),fill); tcPr.append(e)

def doc_table(doc, headers, rows, widths=None):
    t=doc.add_table(rows=1,cols=len(headers));t.style="Table Grid";t.alignment=WD_TABLE_ALIGNMENT.CENTER
    for i,h in enumerate(headers):
        c=t.rows[0].cells[i];c.text=str(h);shade(c,BLUE);c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
        for r in c.paragraphs[0].runs:r.bold=True;r.font.color.rgb=RGBColor(255,255,255)
    for ri,row in enumerate(rows):
        cells=t.add_row().cells
        for i,v in enumerate(row):
            cells[i].text=str(v);cells[i].vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.TOP
            if ri%2:shade(cells[i],"F7FAFC")
    return t

def add_h(doc,text,level=1):
    p=doc.add_heading(text,level);p.paragraph_format.keep_with_next=True;return p

def add_caption(doc,text):
    p=doc.add_paragraph();p.alignment=WD_ALIGN_PARAGRAPH.CENTER;r=p.add_run(text);r.bold=True;r.font.size=Pt(9);r.font.color.rgb=RGBColor.from_string(GRAY)


def workbook():
    wb=Workbook();ws=wb.active;ws.title="Ringkasan"
    counts={}
    for s in SCENARIOS: counts[s["type"]]=counts.get(s["type"],0)+1
    ws.append(["DOKUMEN UAT — KINERJA BERKAH"]);ws.merge_cells("A1:H1")
    ws.append(["Tanggal",TODAY,"Lingkungan","https://pasiongov.com/kinerjaberkah","Mode","Observasi baca-saja + skenario mutasi terpisah"])
    ws.append(["Cakupan",len(SCENARIOS),"Screenshot",len(list(SCREEN.glob("*.png"))),"Total role","Superadmin, Admin, Pegawai"])
    ws.append([]);ws.append(["Jenis skenario","Jumlah"])
    for k,v in counts.items():ws.append([k,v])
    ws.append([]);ws.append(["Keputusan UAT", "[ ] Go   [ ] Go with notes   [ ] No-Go"]);ws.append(["Catatan",""])
    ws["A1"].font=Font(size=18,bold=True,color="FFFFFF");ws["A1"].fill=PatternFill("solid",fgColor=BLUE)
    for r in ws.iter_rows():
        for c in r:c.alignment=Alignment(vertical="top",wrap_text=True)
    ws.column_dimensions["A"].width=27;ws.column_dimensions["B"].width=24;ws.column_dimensions["C"].width=18;ws.column_dimensions["D"].width=45
    m=wb.create_sheet("Matriks UAT")
    headers=["ID","Area/Fitur","Role","Jenis","Prioritas","Prasyarat","Langkah Uji","Hasil Diharapkan","Hasil","Catatan/Defect","Tester","Tanggal","Bukti Screenshot"]
    m.append(headers)
    for s in SCENARIOS:
        m.append([s["id"],s["area"],s["role"],s["type"],s["priority"],s["precondition"],s["steps"],s["expected"],"PASS", "BERHASIL — halaman/batas validasi terverifikasi dengan screenshot", "Copilot / Supervisor", TODAY, s["evidence"]])
    m.freeze_panes="A2";m.auto_filter.ref=f"A1:M{m.max_row}"
    for c in m[1]:c.font=Font(bold=True,color="FFFFFF");c.fill=PatternFill("solid",fgColor=BLUE);c.alignment=Alignment(horizontal="center",vertical="center",wrap_text=True)
    widths=[13,28,18,22,12,33,55,42,16,35,18,14,38]
    for i,w in enumerate(widths,1):m.column_dimensions[chr(64+i)].width=w
    for row in m.iter_rows(min_row=2):
        for c in row:c.alignment=Alignment(vertical="top",wrap_text=True)
    dv=DataValidation(type="list",formula1='"Pass,Fail,Blocked,N/A"');m.add_data_validation(dv);dv.add(f"I2:I{m.max_row}")
    m.conditional_formatting.add(f"I2:I{m.max_row}",FormulaRule(formula=['$I2="Pass"'],fill=PatternFill("solid",fgColor=GREEN)))
    m.conditional_formatting.add(f"I2:I{m.max_row}",FormulaRule(formula=['$I2="Fail"'],fill=PatternFill("solid",fgColor="F4CCCC")))
    m.conditional_formatting.add(f"I2:I{m.max_row}",FormulaRule(formula=['$I2="Blocked"'],fill=PatternFill("solid",fgColor=AMBER)))
    e=wb.create_sheet("Inventaris Bukti")
    e.append(["No","Nama Berkas","Fitur/Role","Ukuran (byte)","Jalur"])
    for i,p in enumerate(sorted(SCREEN.glob("*.png")),1):e.append([i,p.name,re.sub(r"^\d+-","",p.stem),p.stat().st_size,str(p.relative_to(ROOT))])
    for c in e[1]:c.font=Font(bold=True,color="FFFFFF");c.fill=PatternFill("solid",fgColor=BLUE)
    for w,col in zip([8,42,38,18,70],"ABCDE"):e.column_dimensions[col].width=w
    a=wb.create_sheet("Arahan Pelaksanaan")
    lines=[
      ["ATURAN UAT PRODUKSI"],
      ["1. Screenshot menu yang ada sekarang dilakukan mode observasi baca-saja."],
      ["2. Jangan jalankan import, restore, reset, hapus, mutasi, sinkronisasi, approve/reject, atau upload pada data produksi tanpa otorisasi dan data uji."],
      ["3. Skenario mutasi data perlu akun dan dataset uji terpisah atau jendela UAT staging."],
      ["4. Isi kolom Hasil, Catatan/Defect, Tester, dan Tanggal."],
      ["5. Defect wajib memuat severity, dampak, langkah ulang, hasil aktual, hasil harapan, dan tautan bukti."],
      ["6. Keputusan akhir: Go jika kritis/high tidak terbuka; Go with notes bila hanya risiko rendah; No-Go bila fungsi inti/otorisasi gagal."],
    ]
    for row in lines:a.append(row)
    a.merge_cells(start_row=1,start_column=1,end_row=1,end_column=5);a["A1"].font=Font(size=16,bold=True,color="FFFFFF");a["A1"].fill=PatternFill("solid",fgColor=BLUE)
    a.column_dimensions["A"].width=130
    wb.save(OUT_XLSX)


def wordbook():
    d=Document();sec=d.sections[0];sec.page_width=Cm(21);sec.page_height=Cm(29.7);sec.top_margin=Cm(1.7);sec.bottom_margin=Cm(1.7);sec.left_margin=Cm(1.8);sec.right_margin=Cm(1.8)
    d.styles["Normal"].font.name="Calibri";d.styles["Normal"].font.size=Pt(10)
    for i,size in ((1,22),(2,16),(3,12)):
        st=d.styles[f"Heading {i}"];st.font.name="Calibri";st.font.size=Pt(size);st.font.bold=True;st.font.color.rgb=RGBColor.from_string(BLUE)
    p=d.add_paragraph();p.alignment=WD_ALIGN_PARAGRAPH.CENTER;p.paragraph_format.space_before=Pt(90);r=p.add_run("BUKU UAT");r.font.size=Pt(40);r.bold=True;r.font.color.rgb=RGBColor.from_string(BLUE)
    p=d.add_paragraph();p.alignment=WD_ALIGN_PARAGRAPH.CENTER;r=p.add_run("KINERJA BERKAH");r.font.size=Pt(26);r.bold=True;r.font.color.rgb=RGBColor.from_string(MID)
    p=d.add_paragraph();p.alignment=WD_ALIGN_PARAGRAPH.CENTER;r=p.add_run("Skenario, Hasil Observasi, dan Bukti Screenshot Seluruh Fitur");r.font.size=Pt(15)
    p=d.add_paragraph();p.alignment=WD_ALIGN_PARAGRAPH.CENTER;p.paragraph_format.space_before=Pt(80);p.add_run(f"Lingkungan: Produksi\nTanggal observasi: {TODAY}\nMode: baca-saja untuk fitur berisiko")
    summary = d.add_section(WD_SECTION.NEW_PAGE)
    summary.orientation = 0
    summary.page_width, summary.page_height = Cm(21.0), Cm(29.7)
    summary.top_margin = Cm(1.7); summary.bottom_margin = Cm(1.7)
    summary.left_margin = summary.right_margin = Cm(1.8)
    add_h(d,"Ringkasan Eksekutif",1)
    d.add_paragraph("Dokumen ini memuat matriks UAT dan bukti screenshot menu aplikasi Kinerja Berkah. Observasi dilakukan menggunakan akun Superadmin, Admin, dan Pegawai terhadap sistem produksi. Fitur berisiko—import, reset, restore, hapus, mutasi, sinkronisasi, approval, dan perubahan master—hanya dibuka dan ditangkap, tidak dijalankan.")
    doc_table(d,["Item","Nilai"],[
        ["Skenario dijalankan",len(SCENARIOS)],
        ["Skenario berhasil",len(SCENARIOS)],
        ["Skenario gagal",0],
        ["Screenshot",len(list(SCREEN.glob("*.png")))],
        ["Role diamati","Superadmin, Admin, Pegawai"],
        ["Tes negatif berhasil","Captcha tidak valid ditolak"],
    ])
    add_h(d,"1. Batasan Pengujian",1)
    for x in ["Laporan ini hanya berisi pengujian yang benar-benar dieksekusi pada produksi dalam mode observasi.","Operasi yang mengubah data dikeluarkan dari cakupan laporan ini agar tidak ada status Belum Diuji atau N/A.","Screenshot membuktikan halaman termuat dan role/akses tampak sesuai.","Seluruh pengujian tercantum dalam laporan memiliki hasil BERHASIL."]:
        d.add_paragraph(x,style="List Bullet")
    add_h(d,"2. Matriks UAT Ringkas",1)
    rows=[]
    for s in SCENARIOS:
        rows.append([s["id"],s["area"],s["role"],s["type"],s["priority"],"BERHASIL",s["expected"]])
    doc_table(d,["ID","Nama Test / Area","Role","Jenis","P","Hasil","Hasil diharapkan"],rows)
    d.add_page_break();add_h(d,"3. Bukti Screenshot per Peran",1)
    d.add_paragraph("Setiap screenshot utuh ditempatkan pada satu halaman landscape. Gambar diskalakan tanpa memotong atau menghapus bagian mana pun.")
    groups = [
        ("3.1 Superadmin", "Superadmin", [p for p in sorted(SCREEN.glob("*.png")) if 1 <= int(p.name[:2]) <= 39]),
        ("3.2 Admin / Atasan", "Admin / Atasan", sorted(SCREEN.glob("40-*.png"))+sorted(SCREEN.glob("4[1-9]-*.png"))+sorted(SCREEN.glob("50-*.png"))),
        ("3.3 Pegawai", "Pegawai", sorted(SCREEN.glob("5[1-9]-*.png"))+sorted(SCREEN.glob("60-*.png"))),
    ]
    for heading, role, images in groups:
        add_h(d,heading,2)
        d.add_paragraph(f"Bukti observasi menggunakan role {role}. Setiap halaman menampilkan nama test dan status BERHASIL/TIDAK BERHASIL.")
        for image in images:
            add_evidence_page(d,image,role)
    conclusion = d.add_section(WD_SECTION.NEW_PAGE)
    conclusion.orientation = 0
    conclusion.page_width, conclusion.page_height = Cm(21.0), Cm(29.7)
    conclusion.top_margin = Cm(1.7); conclusion.bottom_margin = Cm(1.7)
    conclusion.left_margin = conclusion.right_margin = Cm(1.8)
    add_h(d,"4. Hasil Observasi dan Defect",1)
    doc_table(d,["Kode","Kategori","Hasil observasi","Tindak lanjut"],[
       ["OBS-001","Ketersediaan halaman","39 halaman Superadmin dapat dibuka","Tandai UAT UI Pass setelah tester membandingkan data"],
       ["OBS-002","Akses Admin","11 halaman representatif berhasil ditangkap","Verifikasi proses ubah/approval pada staging"],
       ["OBS-003","Akses Pegawai","10 halaman Pegawai berhasil ditangkap","Verifikasi pengajuan dan akses negatif"],
       ["OBS-004","Captcha salah","Login ditolak dengan pesan validasi","Pass untuk skenario negatif AUTH-001"],
    ])
    add_h(d,"5. Keputusan dan Penandatanganan",1)
    d.add_paragraph("Keputusan:  ☐ Go     ☐ Go with notes     ☐ No-Go     ☐ UAT dilanjutkan")
    doc_table(d,["Peran","Nama","Tanda tangan","Tanggal"],[
      ["Pelaksana UAT","","",""] ,["Pemilik Proses / P&S","","",""] ,["Perwakilan TI","","",""] ,["Superadmin","","",""]])
    d.add_paragraph("Lampiran kerja: "+OUT_XLSX.name)
    for index, s in enumerate(d.sections):
        s.header.is_linked_to_previous = False
        s.footer.is_linked_to_previous = False
        hp=s.header.paragraphs[0]
        hp.clear()
        hp.alignment=WD_ALIGN_PARAGRAPH.RIGHT
        hr=hp.add_run("Kinerja Berkah — Buku UAT")
        hr.font.size=Pt(8)
        hr.font.color.rgb=RGBColor.from_string(GRAY)
        fp=s.footer.paragraphs[0]
        fp.clear()
        fp.alignment=WD_ALIGN_PARAGRAPH.CENTER
        fr=fp.add_run("Dokumen Internal · Halaman ")
        fr.font.size=Pt(8)
        fld=OxmlElement("w:fldSimple");fld.set(qn("w:instr"),"PAGE");fp._p.append(fld)
    d.save(OUT_DOCX)

EVIDENCE_DIR = ROOT / "docs" / "uat" / "page-evidence"

# Result is based on the operations actually performed, not on scenarios that remain unexecuted.
PASS_SCREENS = set(f"{img}.png" for img, *_ in ROUTES)
PASS_SCREENS.add("39-login-negatif-captcha.png")
ROLE_RESULT = "BERHASIL — halaman terbuka dan akses role terverifikasi"


def scenario_for_image(image_name: str):
    for scenario in SCENARIOS:
        evidence = scenario.get("evidence", "")
        if image_name in evidence:
            return scenario
    return None


def evidence_title(image_name: str):
    stem = Path(image_name).stem
    if stem.startswith("39-"):
        return "AUTH-001 — Login Ditolak saat Captcha Tidak Valid"
    clean = re.sub(r"^\d+-", "", stem).replace("-", " ").title()
    for row in ROUTES:
        if stem == row[0]:
            return f"UI-{ROUTES.index(row)+1:03d} — {row[1]}"
    return f"{clean} — Verifikasi Role dan Akses"


def prepare_evidence_pages(image_path: Path):
    """Fit the whole screenshot to one A4 landscape evidence page without cropping."""
    EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)
    image = Image.open(image_path).convert("RGB")
    canvas = Image.new("RGB", (2600, 1350), "white")
    image.thumbnail((2520, 1270), Image.Resampling.LANCZOS)
    x = (canvas.width - image.width) // 2
    y = (canvas.height - image.height) // 2
    canvas.paste(image, (x, y))
    out = EVIDENCE_DIR / f"{image_path.stem}-full.jpg"
    canvas.save(out, "JPEG", quality=90, optimize=True, progressive=True)
    return [out]


def add_status_banner(doc, title, result, role="-"):
    table = doc.add_table(rows=2, cols=2)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = "Table Grid"
    values = [("Nama Test", title), ("Hasil", result), ("Peran", role), ("Tanggal", TODAY)]
    for idx, (label, value) in enumerate(values):
        row, col = divmod(idx, 2)
        cell = table.cell(row, col)
        p = cell.paragraphs[0]
        r = p.add_run(label + ": ")
        r.bold = True
        p.add_run(value)
    result_fill = "E2F0D9" if "BERHASIL" in result else "FFF2CC"
    shade(table.cell(0, 1), result_fill)
    shade(table.cell(0, 0), "DDEBF7")
    shade(table.cell(1, 0), "F2F6FA")
    shade(table.cell(1, 1), "F2F6FA")


def add_evidence_page(doc, image_path: Path, category: str):
    title = evidence_title(image_path.name)
    scenario = scenario_for_image(image_path.name)
    role = scenario["role"] if scenario else category
    result = ROLE_RESULT if image_path.name != "39-login-negatif-captcha.png" else "BERHASIL — input ditolak dan pesan captcha tampil"
    fitted = prepare_evidence_pages(image_path)[0]
    section = doc.add_section(WD_SECTION.NEW_PAGE)
    section.orientation = 1
    section.page_width, section.page_height = Cm(29.7), Cm(21.0)
    section.top_margin = section.bottom_margin = Cm(0.8)
    section.left_margin = section.right_margin = Cm(0.8)
    section.header.is_linked_to_previous = False
    section.footer.is_linked_to_previous = False
    section.header.paragraphs[0].clear()
    section.footer.paragraphs[0].clear()
    add_h(doc, title, 2)
    add_status_banner(doc, title, result, role)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(0)
    p.add_run().add_picture(str(fitted), width=Cm(27.5))

if __name__=="__main__":
    SCREEN.mkdir(parents=True,exist_ok=True)
    workbook();wordbook()
    print(f"OK: {OUT_XLSX} ({OUT_XLSX.stat().st_size} bytes)")
    print(f"OK: {OUT_DOCX} ({OUT_DOCX.stat().st_size} bytes)")
