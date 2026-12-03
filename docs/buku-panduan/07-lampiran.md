# Lampiran A: Peta Menu dan Halaman {.unnumbered}

| Kelompok | Menu | Jalur halaman | Pegawai | Admin | Superadmin |
|:--------------|:-------------------------------|:---------------------------------|:---:|:---:|:---:|
| Dashboard | Dashboard Overview | / | Ya | Ya | Ya |
| Dashboard | KPI Konsolidasi | /konsolidasi-unit | Ya | Ya | Ya |
| KPI Management | KPI Individu | /kpi-individu | Ya | Ya | Ya |
| KPI Management | KPI Unit | /kpi-unit-kantor | Ya | Ya | Ya |
| KPI Management | Scorecard | /kpi-unit | Ya | Ya | Ya |
| KPI Management | Edit Realisasi Unit | /kpi-unit-edit | Tidak | Tidak | Ya |
| KPI Management | Target Tahunan | /target-tahunan | Tidak | Ya | Ya |
| KPI Management | Persetujuan KPI | /approval-kpi | Ya | Ya | Ya |
| Laporan & Analisis | Laporan KPI Konsolidasi | /laporan?tab=konsolidasi | Ya | Ya | Ya |
| Laporan & Analisis | Laporan Per Unit | /laporan?tab=per-unit | Ya | Ya | Ya |
| Laporan & Analisis | Laporan Individu | /laporan?tab=individu | Ya | Ya | Ya |
| Laporan & Analisis | Analisis Tren | /laporan?tab=tren | Ya | Ya | Ya |
| Laporan & Analisis | Export Data | /laporan?tab=export | Tidak | Ya | Ya |
| Laporan & Analisis | File Evidence | /file-evidence | Ya | Ya | Ya |
| Master Data | Manajemen Pengguna | /pengguna-akses?tab=pengguna | Tidak | Tidak | Ya |
| Master Data | Role & Hak Akses | /pengguna-akses?tab=role | Tidak | Tidak | Ya |
| Master Data | Unit Kerja / Organisasi | /pengguna-akses?tab=unit | Tidak | Ya | Ya |
| Master Data | Atasan Langsung | /pengguna-akses?tab=atasan | Tidak | Ya | Ya |
| Master Data | Master KPI | /kpi-management?tab=master | Tidak | Ya | Ya |
| Master Data | Perspektif KPI | /kpi-management?tab=perspektif | Tidak | Ya | Ya |
| Master Data | Satuan & Skala | /kpi-management?tab=satuan | Tidak | Ya | Ya |
| Master Data | Bobot & Parameter | /kpi-management?tab=bobot | Tidak | Ya | Ya |
| Pengaturan Sistem | Data Pegawai | /data-pegawai | Tidak | Ya | Ya |
| Pengaturan Sistem | Mutasi / Rotasi Pegawai | /mutasi-pegawai | Tidak | Ya | Ya |
| Pengaturan Sistem | Workflow Approval | /workflow-approval | Tidak | Ya | Ya |
| Pengaturan Sistem | Periode & Kalender | /periode-kalender | Tidak | Ya | Ya |
| Pengaturan Sistem | Notifikasi | /notifikasi | Tidak | Ya | Ya |
| Pengaturan Sistem | Integrasi & API | /integrasi-api | Tidak | Ya | Ya |
| Pengaturan Sistem | Audit Trail / Log Aktivitas | /log-trails | Tidak | Ya | Ya |
| Administrasi | Backup & Restore Data | /backup-restore | Tidak | Tidak | Ya |
| Administrasi | Import Data | /upload-kpi | Tidak | Tidak | Ya |
| Administrasi | Upload KPI Mutasi | /upload-kpi-mutasi | Tidak | Tidak | Ya |
| Administrasi | Reset Data KPI | /reset-data-kpi | Tidak | Tidak | Ya |
| Bantuan | Panduan Pengguna | /panduan | Ya | Ya | Ya |
| Bantuan | FAQ & Bantuan | /faq | Ya | Ya | Ya |

::: {custom-style="Catatan"}
**Catatan.** Seluruh jalur diawali `/kinerjaberkah`. Tampilan menu dapat dibatasi lebih lanjut oleh pengaturan hak akses per modul.
:::

# Lampiran B: Batas Indeks Bawaan {.unnumbered}

Nilai berikut adalah pengaturan awal. Admin dapat mengubahnya pada **Bobot & Parameter**. Pencapaian dalam persen. Untuk Minimize C (Stabilize), nilai adalah selisih Realisasi dikurangi Target.

| Skala | Indeks 1 | Indeks 2 | Indeks 3 | Indeks 4 | Indeks 5 |
|:-------------|:-----------|:--------------|:--------------|:--------------|:---------|
| Maximize A | di bawah 60 | 60 sampai di bawah 100 | 100 sampai di bawah 105 | 105 sampai 110 | di atas 110 |
| Maximize B | di bawah 80 | 80 sampai di bawah 100 | 100 sampai di bawah 110 | 110 sampai 120 | di atas 120 |
| Maximize C | di bawah 60 | 60 sampai di bawah 100 | 100 sampai di bawah 120 | 120 sampai 140 | di atas 140 |
| Minimize A | di bawah 60 | 60 sampai di bawah 100 | 100 sampai di bawah 110 | 110 sampai 120 | di atas 120 |
| Minimize B | di bawah 40 | 40 sampai di bawah 60 | 60 sampai di bawah 80 | 80 sampai 100 | di atas 100 |
| Faster is better | di bawah 80 | 80 sampai di bawah 100 | 100 sampai di bawah 110 | 110 sampai 120 | di atas 120 |
| Minimize C (selisih) | lebih dari 1 | lebih dari 0,25 sampai 1 | lebih dari 0 sampai 0,25 | tepat 0 | kurang dari 0 |

Predikat indeks per KPI:

| Indeks | Predikat |
|:------:|:-------------|
| 1 | Kurang |
| 2 | Cukup |
| 3 | Baik |
| 4 | Sangat Baik |
| 5 | Istimewa |

# Lampiran C: Daftar Istilah {.unnumbered}

| Istilah | Arti |
|:--------------------|:--------------------------------------------------------------|
| Approved | Status KPI yang telah disetujui dan terkunci |
| Atasan langsung | Pegawai yang namanya atau NPP-nya tercantum pada `supervisi_approval` bawahan |
| Audit Trail | Jejak tindakan pengguna pada sistem |
| BSC | Balanced Scorecard, kerangka empat perspektif kinerja |
| Bobot | Proporsi pengaruh KPI terhadap skor akhir |
| Cascading | Penurunan KPI dari level atas ke unit atau jabatan di bawahnya |
| Draft | Status KPI yang masih dapat diedit |
| HRIS | Sistem informasi sumber daya manusia Bank SUMUT |
| Hasil | Bobot dikali indeks, dibagi 100 |
| Indeks | Nilai 1 sampai 5 dari konversi pencapaian |
| KC | Kantor Cabang |
| KCK | Kantor Cabang Koordinator |
| KCP | Kantor Cabang Pembantu |
| KPI | Key Performance Indicator |
| KPI master | Indikator induk yang dihimpun dari KPI anak |
| MFA | Multi-factor authentication, verifikasi dengan kode tambahan |
| NPP | Nomor Pokok Pegawai |
| Pencapaian | Persentase hasil perbandingan realisasi dan target menurut polaritas |
| Polaritas | Arah penilaian: Maximize, Minimize, Faster, Range, atau Stabilize |
| Predikat | Kategori kualitas hasil penilaian |
| Rejected | Status KPI yang ditolak atasan |
| Skor akhir | Jumlah hasil seluruh KPI dalam satu scorecard |
| Submitted | Status KPI yang sudah diajukan dan menunggu keputusan |
| Tutup buku | Penetapan bulan yang tidak boleh lagi diubah |
| YTD | Year to Date, kumulatif sampai bulan penilaian |

# Lampiran D: Kontak dan Eskalasi {.unnumbered}

| Kebutuhan | Hubungi | Informasi yang disiapkan |
|:----------------------------------|:-------------------------|:------------------------------------|
| Lupa password, akun terkunci | Superadmin | Nama, NPP, unit |
| Atasan langsung salah | Admin unit | NPP pegawai dan nama atasan yang benar |
| Template KPI atau bobot | Admin | Jabatan dan unit |
| Kesalahan sistem atau akses tidak sah | Divisi TI | Halaman, waktu, pesan, langkah yang dilakukan |
| Perubahan rumus atau batas indeks | Divisi Perencanaan dan Strategis | Dasar keputusan resmi |

::: {custom-style="Catatan"}
**Catatan.** Isi nama kontak, nomor telepon internal, dan jam layanan sesuai ketentuan unit Anda pada lembar ini sebelum dokumen didistribusikan.
:::

# Lampiran E: Riwayat Dokumen {.unnumbered}

| Edisi | Tanggal | Perubahan |
|:--------|:-------------------|:--------------------------------------------------------------|
| 1.0 | 25 November 2026 | Edisi pertama dalam format buku, mencakup seluruh peran dan fitur aplikasi |
