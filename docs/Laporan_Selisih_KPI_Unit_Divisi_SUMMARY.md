# Laporan Selisih KPI Unit Divisi

Sumber: `KPI - Validasi Nilai Unit Divisi.xlsx`  
Dibandingkan dengan DB produksi (divisi/departemen/ukk/unit/project).  
Waktu: 2026-11-13T19:51:47

## Ringkasan

- KPI di Excel (setelah dedupe): **310**
- Baris temuan (semua): **2755**
- Temuan salah/selisih nyata: **47**
- Setara beda skala tulis (bukan error): **2708**
- Kandidat update sync: **0**

| Jenis | Jumlah | Arti |
|---|---:|---|
| FORMAT_OK_SCALE | 2708 | Excel rasio vs DB % — nilai setara |
| TARGET_TAHUN_DIFF | 45 | Target tahun beda (sering label teks vs angka) |
| EXTRA_IN_DB | 1 | Ada di DB, tidak di Excel |
| EXCEL_SHEET_WRONG | 1 | Isi sheet Excel tidak sesuai unit |

## Unit bermasalah (prioritas — selain beda skala)

| Unit | DB? | Missing | Extra | Selisih nilai | Bobot Excel |
|---|---|---:|---:|---:|---:|
| Divisi SME & Commercial | YA | 0 | 0 | 6 | 100.0 |
| Divisi Kepatuhan | YA | 0 | 0 | 4 | 100.0 |
| UKK APU PPT & PPPSPM | YA | 0 | 0 | 4 | 100.0 |
| Divisi Human Capital | YA | 0 | 0 | 3 | 100.0 |
| Divisi Umum | YA | 0 | 1 | 3 | 100.0 |
| Divisi Funding & Wealth Management | YA | 0 | 0 | 3 | 100.0 |
| Unit Anti Fraud | YA | 0 | 0 | 3 | 100.0 |
| UKK Comercial Business Center | YA | 0 | 0 | 3 | 100.0 |
| Divisi Audit Internal | YA | 0 | 0 | 2 | 100.0 |
| Divisi Keuangan | YA | 0 | 0 | 2 | 100.0 |
| Divisi Teknologi Informasi | YA | 0 | 0 | 2 | 100.0 |
| Divisi Perencanaan Strategis | YA | 0 | 0 | 2 | 100.0 |
| Departemen Hukum | YA | 0 | 0 | 2 | 100.0 |
| Divisi Corporate Secretary | YA | 0 | 0 | 1 | 100.0 |
| Divisi Manajemen Risiko | YA | 0 | 0 | 1 | 100.0 |
| Divisi Operasional | YA | 0 | 0 | 1 | 100.0 |
| Divisi Kredit Konsumer | YA | 0 | 0 | 1 | 100.0 |
| Project Team Corporate Culture & Service | YA | 0 | 0 | 1 | 100.0 |
| UKK Internal Control over Financial Report | YA | 0 | 0 | 1 | 100.0 |

File lengkap: `Laporan_Selisih_KPI_Unit_Divisi_20261113_1951.xlsx`

### Catatan
- Bobot Excel pecahan (0.15) disimpan sistem sebagai % (15).
- Realisasi/target % Excel sering rasio (0.95) vs DB persen (95) → `FORMAT_OK_SCALE` (setara).
- Sheet **UUS** di file validasi berisi KPI Kredit Konsumer (salah sheet) — tidak di-sync.
- Divisi Operasional & Unit Anti Fraud sudah di-seed dari Individu pemimpin lalu diselaraskan Excel.