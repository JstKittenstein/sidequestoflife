# Test report — sidequestoflife

Status pemeriksaan pada saat paket dibuat:

| Check | Status | Detail |
|---|---|---|
| Source/package structure | PASS | File aplikasi, konfigurasi, SQL, dan dokumentasi tersedia. |
| TypeScript compiler | NOT RUN | Dependency install tidak dijalankan pada environment pembuatan paket. Jalankan `npm install` lalu `npm run typecheck`. |
| ESLint | NOT RUN | Jalankan `npm install` lalu `npm run lint`. |
| Next.js production build | NOT RUN | Jalankan `npm install` lalu `npm run build`. |
| Supabase SQL execution | NOT RUN | Tidak terhubung ke project Supabase pengguna. |
| Auth / RLS integration | NOT RUN | Memerlukan project Supabase dan akun owner. |
| Ledger / settlement integration | NOT RUN | RPC disediakan dalam SQL; perlu diuji pada project staging sebelum transaksi riil. |
| OCR / CSV / XLSX import | NOT IMPLEMENTED | Import Center placeholder; OCR memerlukan provider eksternal. |

## Manual smoke test setelah konfigurasi
1. Buat user owner dan login melalui Settings.
2. Pastikan Personal Wallet dan Betting Wallet muncul dengan saldo awal 0.
3. Tambahkan dana awal via SQL `update public.accounts set balance=...` hanya untuk initial setup/testing, atau gunakan `adjust_wallet` RPC dengan alasan.
4. Deposit sebagian Personal Wallet ke Betting Wallet; verifikasi jumlah total wallet tidak berubah.
5. Buat slip pending; verifikasi betting balance berkurang dan pending exposure bertambah.
6. Settle slip Won/Lost/Void/Cashout; pastikan slip tidak dapat disettle dua kali.
7. Periksa `ledger_entries` untuk setiap transaksi; total debit dan credit harus sama.
8. Login dengan user lain (jika dibuat untuk QA) dan pastikan RLS tidak menampilkan data user pertama.

**Tidak ada klaim build, test, atau SQL deployment berhasil** karena dependency dan Supabase belum dijalankan pada environment target.
