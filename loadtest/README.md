# Load test — Kinerja Berkah

Skrip k6 untuk simulasi **2400 pegawai login bersamaan** (tanggal kritis tutup buku).

| File | Fungsi |
| --- | --- |
| `login-2400.js` | Skenario smoke / ramp / spike |
| `users.csv.example` | Template kredensial |
| `users.csv` | Data nyata (jangan di-commit) |
| `results/` | Output ringkasan JSON |

Panduan lengkap & acceptance: [`docs/Load-Test-2400-Login.md`](../docs/Load-Test-2400-Login.md).

```bash
brew install k6
cp loadtest/users.csv.example loadtest/users.csv
# edit users.csv

k6 run loadtest/login-2400.js \
  -e BASE_URL=https://STAGING/kinerjaberkah/api \
  -e USERS_FILE=loadtest/users.csv \
  -e SCENARIO=smoke
```
