# Kata Pengantar {.unnumbered}

Kinerja Berkah adalah sistem informasi manajemen kinerja Bank SUMUT yang menggunakan kerangka *Balanced Scorecard*. Sistem ini menghimpun target, realisasi, persetujuan, dan pelaporan Key Performance Indicator (KPI) untuk seluruh jenjang organisasi, mulai dari pegawai pelaksana, kantor cabang, divisi, hingga tingkat korporasi.

Buku ini disusun sebagai pegangan lengkap bagi seluruh pengguna. Pegawai dapat mempelajari cara mengisi dan mengajukan realisasi. Atasan dapat memahami cara meninjau, menyetujui, menolak, serta membimbing bawahan melalui komentar dan rencana aksi. Admin dapat mengelola data pegawai, mutasi, target, dan master KPI. Superadmin dapat menjalankan pengelolaan pengguna, impor data, cadangan, dan pemulihan dengan aman.

Setiap bab ditulis dengan urutan yang sama: tujuan, siapa yang memakai fitur, langkah kerja, aturan yang berlaku, dan hal yang perlu diwaspadai. Penjelasan rumus perhitungan skor disajikan lengkap dengan contoh hitung pada Bab 18 agar hasil di aplikasi dapat diperiksa kembali secara mandiri.

Semoga buku ini membantu seluruh insan Bank SUMUT menjalankan penilaian kinerja yang tertib, transparan, dan dapat dipertanggungjawabkan.

Divisi Teknologi Informasi

# Cara Menggunakan Buku Ini {.unnumbered}

## Siapa membaca bab apa {.unnumbered}

Buku ini dapat dibaca berurutan, tetapi setiap pengguna cukup memulai dari bab yang sesuai dengan perannya.

| Peran Anda | Bab yang wajib dibaca | Bab pendukung |
|:--------------------------|:------------------------------|:---------------------------|
| Pegawai | 2, 3, 5, 6, 7, 9 | 4, 8, 11, 18, 20 |
| Atasan langsung | 2, 3, 6, 7, 8 | 4, 10, 11, 18, 20 |
| Pimpinan unit kantor | 5, 7, 8, 10 | 4, 11, 18 |
| Admin | 12, 13, 16 | 6, 7, 10, 11, 18, 21 |
| Superadmin | 14, 15, 16, 17 | 12, 13, 19, 21 |
| Tim TI dan pengawas | 16, 17, 19 | 18, 20, Lampiran A |

## Konvensi penulisan {.unnumbered}

| Penulisan | Arti |
|:--------------------------|:--------------------------------------------------------------|
| **KPI Individu** | Nama menu, halaman, tab, atau tombol seperti yang tampil di aplikasi |
| KPI Management → KPI Individu | Jalur menu: klik kelompok menu di sebelah kiri, lalu klik sub menu |
| `supervisi_approval` | Nama bidang atau istilah teknis yang muncul pada data |
| Jan, Feb, ..., Des | Kode bulan yang dipakai pada kolom realisasi dan target |

## Kotak informasi {.unnumbered}

Beberapa kotak berwarna dipakai sepanjang buku:

::: {custom-style="Catatan"}
**Catatan.** Informasi tambahan yang membantu memahami aturan atau tampilan.
:::

::: {custom-style="Tips"}
**Tips.** Cara kerja yang lebih cepat atau lebih aman.
:::

::: {custom-style="Peringatan"}
**Peringatan.** Tindakan yang dapat menimbulkan kehilangan data, salah hitung, atau pelanggaran keamanan. Baca sebelum melanjutkan.
:::

::: {custom-style="Contoh"}
**Contoh.** Ilustrasi dengan angka atau situasi nyata.
:::

## Cakupan dan versi {.unnumbered}

Buku ini menjelaskan aplikasi pada alamat `/kinerjaberkah/` sesuai kondisi November 2026. Nama menu dan jalur halaman mengikuti navigasi yang berlaku saat dokumen disusun. Apabila tampilan Anda sedikit berbeda setelah pembaruan, gunakan menu **Panduan Pengguna** dan **FAQ & Bantuan** di dalam aplikasi sebagai pelengkap, lalu hubungi Divisi TI bila ada perbedaan yang mengganggu pekerjaan.

::: {custom-style="Catatan"}
**Catatan.** Buku ini tidak memuat tangkapan layar karena tampilan antarmuka dapat berubah setiap rilis. Lokasi setiap fitur dijelaskan melalui jalur menu agar tetap berlaku.
:::
