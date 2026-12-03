# Corsec.xlsx vs Aplikasi (Individu + Unit)

Sumber: `Corsec.xlsx` · Unit: Divisi Corporate Secretary · Versi fix: `20261114n`

## Perbaikan yang diterapkan
1. Sync realisasi/target bulanan dari Corsec ke **KPI Individu (Pemimpin)** dan **KPI Unit**
2. Skala RBB/SLA/Followers/% diseragamkan (contoh Jan RBB `1.51/0.95` → `151/95`) — sebelumnya campur rasio vs persen sehingga skor anjlok
3. Nama KPI diseragamkan: `Positive Media Sentiment` → `Meningkatkan Eksposur Media Positif`
4. Aturan skor **0/0 Maximize → 0%** (bukan 100%) agar CSR Jan–Mar selaras Excel
5. Minimize C / stabilize dihitung dulu sebelum aturan 0/0

## Skor akhir bulanan (setelah fix)

| Bulan | Excel | App (Individu=Unit) | Selisih |
|------|------:|--------------------:|--------:|
| Jan | 3.25 | 3.25 | 0 |
| Feb | 3.10 | 3.05 | −0.05 |
| Mar | 2.95 | 2.95 | 0 |
| Apr | 2.95 | 2.95 | 0 |
| Mei | 3.10 | 2.95 | −0.15 |
| Jun | 3.10 | 2.85 | −0.25 |
| Jul | 3.10 | 2.80 | −0.30 |

## Sisa selisih (bukan bug app)
Blok **Index/Skor** di Excel untuk beberapa bulan **tidak konsisten** dengan kolom Realisasi/Target:

- **RBB Mei–Jul**: R/T = `0.10/0.95` (~10%) → indeks 1, tetapi kolom Pencapaian Excel di-hardcode `1.5895` dan skor Excel = 5
- **SLA Implementasi Mei+**: R/T = `100/100` → indeks 3, Excel skor = 5
- **Media Positif Mei–Jul**: R/T = `100/80` (125%) → indeks 5, Excel skor = 3
- **Reputasi Feb**: selisih aktual−target = 1 → indeks 2 (Minimize C), Excel = 3

Aplikasi mengikuti **Realisasi/Target** + polarisasi resmi. Untuk Mei+, skor Excel perlu dikoreksi di file sumber jika ingin angka skor sama persis.

## Hard refresh
Setelah deploy: Ctrl+Shift+R / Cmd+Shift+R (`20261114n`).
