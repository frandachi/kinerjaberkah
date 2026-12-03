# UAT Script — Kinerja Berkah

| Item | Isi |
| --- | --- |
| Aplikasi | Kinerja Berkah (`/kinerjaberkah`) |
| Versi acuan | `20261109d` (atau lebih baru) |
| Penyelenggara UAT | Divisi Perencanaan & Strategis |
| Pendamping teknis | Divisi TI |
| Acuan | User Guide + hasil perbaikan pengujian (bobot 100%, kunci Approved, Audit Trail, rumus skor) |
| Lingkungan | Staging / Production (centang salah satu saat pelaksanaan) |

**Cara isi hasil:** `Pass` / `Fail` / `Blocked` + catatan singkat. Satu baris = satu skenario.

---

## 0. Persiapan data uji

Siapkan akun & data berikut sebelum eksekusi:

| Kode | Peran | Kebutuhan data |
| --- | --- | --- |
| U-PEG | Pegawai (`role=user`) | Memiliki KPI Individu Draft; total bobot dapat diatur 100% dan ≠100% |
| U-ATS | Atasan | Nama/NPP tercantum di `supervisi_approval` milik U-PEG |
| U-ADM | Admin / Superadmin | Akses menu Approval, Audit Trail, Pengguna |
| D-KPI | Set KPI | Minimal 3–5 indikator dengan satuan campuran (%, juta, rasio) + polaritas Maximize/Minimize |

**Prasyarat teknis**

1. Hard refresh browser (Ctrl/Cmd+Shift+R).
2. Captcha login dapat dibaca.
3. Periode bulan tutup buku yang diuji sudah ditentukan (mis. bulan berjalan).
4. Spreadsheet pembanding skor (contoh: `KPI Unit Cabkor Medan-1.xlsx` Sheet2) tersedia untuk modul perhitungan.

---

## 1. Ringkasan modul uji

| Modul | Positif | Negatif |
| --- | --- | --- |
| A. Login & akses | A-P | A-N |
| B. KPI Individu — realisasi & skor | B-P | B-N |
| C. Ajukan (submit) & bobot 100% | C-P | C-N |
| D. Approval, kunci, buka kunci | D-P | D-N |
| E. Audit Trail | E-P | E-N |
| F. Perhitungan skor (vs manual) | F-P | F-N |

---

## 2. Skenario Positif

### A. Login & akses

| ID | Langkah | Hasil diharapkan | Hasil | Catatan |
| --- | --- | --- | --- | --- |
| A-P01 | Login U-PEG dengan username/NPP, password benar, captcha benar | Masuk dashboard; token sesi aktif |  |  |
| A-P02 | Login U-ATS | Masuk; menu Approval KPI tampil sesuai kewenangan |  |  |
| A-P03 | Login U-ADM | Masuk; menu Audit Trail & Approval tersedia |  |  |
| A-P04 | Logout lalu login ulang | Sesi lama tidak dipakai; login baru berhasil |  |  |

### B. KPI Individu — realisasi & skor

| ID | Langkah | Hasil diharapkan | Hasil | Catatan |
| --- | --- | --- | --- | --- |
| B-P01 | Buka KPI Individu milik U-PEG | Daftar KPI, bobot, realisasi/target bulan tampil |  |  |
| B-P02 | Isi realisasi bulan berjalan (angka valid) + Simpan Draft | Data tersimpan; status tetap Draft |  |  |
| B-P03 | Isi KPI satuan **juta** (efisiensi biaya) dengan angka jutaan | Tampilan & skor memakai skala juta, bukan % |  |  |
| B-P04 | Isi KPI % (COF / PDRB / NPL / Kol.1 / temuan) mis. `95` | Ditampilkan sebagai **95%**, bukan 0,95% |  |  |
| B-P05 | Bandingkan skor akhir set KPI dengan perhitungan manual Sheet2 | Selisih skor akhir ≤ 0,01 (2 desimal) |  |  |

### C. Ajukan & bobot 100%

| ID | Langkah | Hasil diharapkan | Hasil | Catatan |
| --- | --- | --- | --- | --- |
| C-P01 | Pastikan total bobot = **100%** (±0,1) dan ada realisasi | Tombol **Ajukan** aktif |  |  |
| C-P02 | Klik **Ajukan** | Status menjadi Submitted; pesan sukses; masuk antrean atasan |  |  |
| C-P03 | Cek Audit Trail (admin) setelah Ajukan | Ada log `SUBMIT_KPI` dengan nama/role user |  |  |

### D. Approval, kunci, buka kunci

| ID | Langkah | Hasil diharapkan | Hasil | Catatan |
| --- | --- | --- | --- | --- |
| D-P01 | U-ATS buka Approval → detail pengajuan U-PEG | Data KPI & skor tampil |  |  |
| D-P02 | U-ATS **Approve** | Status Approved; `is_locked` aktif |  |  |
| D-P03 | U-PEG buka kembali form realisasi | Form **read-only** / tidak dapat diubah |  |  |
| D-P04 | U-ATS/Admin klik **Buka Kunci** | Data terbuka (status Draft); pegawai dapat revisi |  |  |
| D-P05 | Setelah revisi + ajukan ulang, Approve lagi | Terkunci kembali |  |  |
| D-P06 | U-ATS **Reject** pada pengajuan lain | Status Rejected; pegawai dapat perbaikan (tidak terkunci Approved) |  |  |

### E. Audit Trail

| ID | Langkah | Hasil diharapkan | Hasil | Catatan |
| --- | --- | --- | --- | --- |
| E-P01 | Login U-ADM → menu Log / Audit Trail | Daftar log tampil (nama, role, aksi, waktu, IP) |  |  |
| E-P02 | Lakukan login, submit, approve berurutan | Log `LOGIN`, `SUBMIT_KPI`, `APPROVE_KPI` muncul tanpa delay berarti |  |  |
| E-P03 | Lakukan unlock | Log `UNLOCK_KPI` tercatat |  |  |

### F. Perhitungan skor

| ID | Langkah | Hasil diharapkan | Hasil | Catatan |
| --- | --- | --- | --- | --- |
| F-P01 | Ambil 1 set KPI Cabkor/unit yang sudah divalidasi Excel | TOTAL skor aplikasi = TOTAL manual (contoh acuan **2,26**) |  |  |
| F-P02 | Uji KPI Maximize dengan target negatif (growth) | Indeks mengikuti rumus `1+(aktual−target)/\|target\|` sesuai manual |  |  |
| F-P03 | Uji KPI Minimize (NPL) | Indeks memakai selisih rata-rata aktual−target + pita Minimize |  |  |

---

## 3. Skenario Negatif

### A. Login & akses

| ID | Langkah | Hasil diharapkan | Hasil | Catatan |
| --- | --- | --- | --- | --- |
| A-N01 | Login password salah | 401; pesan username/password salah; tidak masuk |  |  |
| A-N02 | Captcha kosong / salah | 400; minta muat ulang captcha |  |  |
| A-N03 | Password salah ≥5× (akun non-exempt) | Akun terkunci ~5 menit (423) |  |  |
| A-N04 | Login akun status nonaktif | 403; ditolak |  |  |
| A-N05 | U-PEG buka URL Audit Trail langsung | Menu tidak ada / API 403 |  |  |

### B. KPI Individu

| ID | Langkah | Hasil diharapkan | Hasil | Catatan |
| --- | --- | --- | --- | --- |
| B-N01 | Isi realisasi non-angka (teks) | Validasi client menolak; data tidak tersimpan |  |  |
| B-N02 | U-PEG mengubah realisasi KPI milik pegawai lain (via API/UI bila mungkin) | 403 / tidak diizinkan |  |  |
| B-N03 | Setelah Approved, U-PEG paksa simpan realisasi (UI atau API) | Ditolak; pesan terkunci |  |  |

### C. Ajukan & bobot

| ID | Langkah | Hasil diharapkan | Hasil | Catatan |
| --- | --- | --- | --- | --- |
| C-N01 | Total bobot ≠ 100% (mis. 95 atau 105) | Tombol **Ajukan** disabled; footnote bobot |  |  |
| C-N02 | Bypass UI: `POST /kpis/submit` saat bobot ≠ 100% | 400; pesan total bobot harus 100% |  |  |
| C-N03 | Ajukan ulang saat status sudah Approved/locked | 400; minta buka kunci |  |  |
| C-N04 | Ajukan tanpa realisasi sama sekali | Tombol Ajukan tetap disabled (client) |  |  |
| C-N05 | U-PEG submit jabatan/unit orang lain | 403 |  |  |

### D. Approval & kunci

| ID | Langkah | Hasil diharapkan | Hasil | Catatan |
| --- | --- | --- | --- | --- |
| D-N01 | Pegawai tanpa bawahan membuka approve orang lain | 403 / tidak muncul di list |  |  |
| D-N02 | U-PEG mencoba **Buka Kunci** sendiri | Tidak ada tombol / API ditolak |  |  |
| D-N03 | Edit / hapus KPI Approved tanpa unlock | 400 terkunci |  |  |

### E. Audit Trail

| ID | Langkah | Hasil diharapkan | Hasil | Catatan |
| --- | --- | --- | --- | --- |
| E-N01 | U-PEG / U-ATS (non-admin) `GET /api/logs` | 403 |  |  |
| E-N02 | Pastikan password/captcha tidak tertulis plain di detail log | Field sensitif ter-redact |  |  |

### F. Perhitungan

| ID | Langkah | Hasil diharapkan | Hasil | Catatan |
| --- | --- | --- | --- | --- |
| F-N01 | Salah satuan (memasukkan rasio 0,95 untuk KPI yang mestinya 95) | Skor menyimpang dari manual — catat sebagai Fail data/entry, bukan Pass rumus |  |  |
| F-N02 | Polaritas terbalik vs katalog | Skor tidak cocok manual — escalate ke perbaikan master KPI |  |  |

---

## 4. Matriks jejak ke persyaratan pengujian

| Persyaratan Divisi P&S | Skenario penutup |
| --- | --- |
| UAT sesuai user guide | Seluruh A–E positif + negatif kritis |
| Akurasi rumus % hingga skor akhir = manual | F-P01 … F-P03, B-P03 … B-P05 |
| Bobot ≠ 100% → Ajukan diblok | C-P01, C-N01, C-N02 |
| Setelah Approved data terkunci; buka hanya atasan/admin | D-P02 … D-P05, D-N02, B-N03 |
| Audit Trail real-time; akses terbatas | E-P01 … E-P03, E-N01 |
| Stress/load 2400 login bersamaan | Lihat `Load-Test-2400-Login.md` |
| Penetration test | Di luar skrip ini (tim keamanan / pihak ketiga) |

---

## 5. Lembar ringkas eksekusi

| Field | Isi |
| --- | --- |
| Tanggal UAT | |
| Lingkungan | Staging / Production |
| Build / cache version | |
| Tester (P&S) | |
| Saksi (TI) | |
| Total skenario | |
| Pass | |
| Fail | |
| Blocked | |
| Keputusan | **Go** / **Go with notes** / **No-Go** |
| Catatan terbuka | |

**Tanda tangan**

| Peran | Nama | Tanda tangan | Tanggal |
| --- | --- | --- | --- |
| Tester P&S | | | |
| Divisi TI | | | |
| Pemilik aplikasi | | | |
