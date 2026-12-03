# Stress / Load Test — 2400 Pegawai Login Bersamaan

| Item | Isi |
| --- | --- |
| Tujuan | Memastikan server menampung beban login massal saat tanggal kritis tutup buku bulanan |
| Target VU | **2400** sesi login bersamaan (setara perkiraan seluruh pegawai) |
| Alat | [k6](https://k6.io/) (`loadtest/login-2400.js`) |
| Lingkungan wajib | **Staging / pre-production** yang spek-nya setara produksi |
| Dilarang | Spike 2400 VU langsung ke produksi tanpa jendela maintenance & persetujuan |

---

## 1. Skenario beban

| Nama (`SCENARIO`) | Pola | Kapan dipakai |
| --- | --- | --- |
| `smoke` | 10 VU × 1 menit | Validasi skrip & kredensial |
| `ramp` | 0→2400 dalam 10 menit, tahan 10 menit | Uji kapasitas realistis |
| `spike` | 0→2400 dalam 2 menit, tahan 5 menit | Simulasi rush jam tutup buku |

Setiap VU: `GET /auth/captcha` → `POST /auth/login` → (opsional) `GET /auth/me` + `GET /kpis`.

---

## 2. Kriteria lulus (Acceptance)

| Metrik | Ambang lulus | Catatan |
| --- | --- | --- |
| Login sukses | ≥ **95%** (`login_error_rate < 0.05`) | Di luar salah password di CSV |
| HTTP failure | < **8%** | Termasuk timeout / 5xx / rate-limit |
| Latency login p95 | < **3 detik** | Dari request login saja |
| Latency login p99 | < **8 detik** | |
| Error 5xx selama tahan beban | ≈ 0 berkelanjutan | Spike singkat boleh dicatat |
| DB / CPU host | Tidak collapse; recovery < 2 menit setelah ramp-down | Pantau panel hosting |

Isi hasil di bagian 6 setelah eksekusi.

---

## 3. Persiapan staging (wajib)

### 3.1 Rate limit

Produksi membatasi:

- `API_RATE_MAX` default **200** / 5 menit / IP
- `CAPTCHA_RATE_MAX` default **120** / 5 menit / IP

Load generator dari **satu IP** akan ditolak jauh sebelum 2400 VU. Untuk jendela uji staging, set di `.env` server lalu restart Passenger:

```bash
API_RATE_MAX=100000
CAPTCHA_RATE_MAX=100000
```

**Kembalikan ke default setelah uji.** Kode membaca env ini dari `server/middleware/rate-limiter.js`.

### 3.2 Data akun uji

1. Salin `loadtest/users.csv.example` → `loadtest/users.csv`
2. Isi minimal puluhan NPP; idealnya **2400 baris** username/NPP + password staging
3. Jangan commit `users.csv` (password)

Jika jumlah baris < 2400, skrip memakai ulang akun (masih valid untuk stress infra, kurang ideal untuk stress DB session unik).

### 3.3 Captcha & worker

Captcha disimpan **in-memory per proses Node**. Jika Passenger multi-worker:

- Captcha dari worker A bisa gagal di worker B → naikkan `captcha_fail`
- Mitigasi uji: sementara 1 worker, atau sticky session di reverse proxy

Skrip k6 membaca huruf captcha dari elemen `<text>` di SVG (bukan OCR).

### 3.4 MFA

Pastikan `MFA_ENABLED` tidak `true` di staging selama load test (atau skrip harus diperluas untuk TOTP).

---

## 4. Cara menjalankan

```bash
# Install k6 (macOS)
brew install k6

cd "/path/ke/kinerjaberkah"

# 1) Smoke
k6 run loadtest/login-2400.js \
  -e BASE_URL=https://STAGING/kinerjaberkah/api \
  -e USERS_FILE=loadtest/users.csv \
  -e SCENARIO=smoke

# 2) Spike 2400 (tutup buku)
mkdir -p loadtest/results
k6 run loadtest/login-2400.js \
  -e BASE_URL=https://STAGING/kinerjaberkah/api \
  -e USERS_FILE=loadtest/users.csv \
  -e SCENARIO=spike \
  -e FETCH_KPI=1 \
  -e SUMMARY_PATH=loadtest/results/login-2400-summary.json
```

Tanpa memanggil KPI setelah login (lebih fokus ke auth):

```bash
k6 run loadtest/login-2400.js -e SCENARIO=ramp -e FETCH_KPI=0 ...
```

---

## 5. Yang dipantau selama uji

| Lapisan | Indikator |
| --- | --- |
| k6 | `login_ok`, `login_fail`, `captcha_fail`, p95 login |
| Web/Passenger | CPU, memory, jumlah proses, restart loop |
| MySQL | Threads connected, slow query, lock wait |
| Apache / reverse proxy | 502/503, connection queue |
| Aplikasi | `server/logs/access.log`, error log |

---

## 6. Lembar hasil

| Field | Isi |
| --- | --- |
| Tanggal | |
| Lingkungan / URL | |
| SCENARIO | smoke / ramp / spike |
| Jumlah akun CSV | |
| Peak VU | |
| login_ok / login_fail / captcha_fail | |
| login p95 (ms) | |
| http_req_failed | |
| API_RATE_MAX / CAPTCHA_RATE_MAX saat uji | |
| Anomali (5xx, OOM, DB) | |
| Keputusan | **Lulus** / **Lulus bersyarat** / **Gagal** |
| Rekomendasi kapasitas | |

| Peran | Nama | Tanda tangan | Tanggal |
| --- | --- | --- | --- |
| Pelaksana load test (TI) | | | |
| Observer P&S | | | |

---

## 7. Catatan ruang lingkup

- Dokumen ini menutup poin pengujian **stress/load** Divisi P&S.
- **Penetration test** tetap dilakukan terpisah (bukan skrip k6 ini).
- UAT fungsional: lihat `UAT-Script-Kinerja-Berkah.md`.
