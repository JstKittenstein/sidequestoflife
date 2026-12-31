# sidequestoflife

Personal financial management terminal berbahasa Indonesia. Aplikasi ini **bukan** bookmaker, prediction engine, atau platform untuk memasang taruhan. Pencatatan slip dilakukan manual oleh pemilik.

## Stack
- Next.js App Router + TypeScript
- Tailwind CSS v4
- Supabase Auth + PostgreSQL + Storage + RLS
- Recharts, Lucide, Sonner, Radix primitives

## Jalankan lokal
1. Install Node.js 20.9+ dan npm.
2. Extract project, lalu jalankan `npm install`.
3. Salin `.env.example` menjadi `.env.local`.
4. Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` dari Supabase project settings (publishable/anon key).
5. Jalankan `npm run dev`, buka `http://localhost:3000`.

## Database dan owner
1. Buat project Supabase baru.
2. Buka SQL Editor dan jalankan seluruh isi `supabase_setup.sql`.
3. Di Authentication → Users, buat akun owner secara manual. Trigger membuat profile dan dua akun wallet otomatis.
4. Login di Settings.

**Penting:** schema SQL ditujukan untuk project Supabase baru. Jalankan hanya sekali. Jangan gunakan service_role key pada frontend. Seluruh nominal menggunakan `numeric`, transaksi ledger disimpan berpasangan, dan RPC memproses saldo dalam transaksi database.

## Migration isi slip
Setelah `supabase_setup.sql`, jalankan `supabase/migrations/002_slip_legs.sql` di SQL Editor **sebelum** deploy kode terbaru. Berisi ID slip otomatis, isi pertandingan, settlement otomatis, dan GRANT akses tabel.

## Deploy Vercel
1. Push folder project ke GitHub.
2. Import repository di Vercel; framework Next.js terdeteksi otomatis.
3. Tambahkan `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` pada Project Settings → Environment Variables.
4. Deploy. Pastikan SQL sudah dijalankan dan owner sudah dibuat.

## Fitur dan batasan build ini
- Dashboard mengambil saldo akun dan aktivitas nyata dari Supabase; tidak ada seeded demo data.
- Finance mendukung income, expense, deposit, dan withdrawal. Penyesuaian saldo tersedia melalui RPC `adjust_wallet` dan wajib alasan.
- Betting mendukung pembuatan slip, pending exposure, dan settlement won/lost/void/cashout. Slip memiliki tabel `bet_legs` untuk multi-leg.
- Analytics dasar menghitung lifetime P/L, ROI, win rate, dan distribusi status dari data slip.
- Risk limits tersimpan dan stake/pending exposure diperiksa pada RPC pembuatan slip. Daily/weekly/monthly loss warning UI belum diimplementasikan.
- Import Center masih berupa flow/placeholder. CSV/XLSX parser + preview/confirm belum diaktifkan.
- OCR tidak aktif tanpa provider dan kredensial. Tidak ada klaim OCR berjalan.
- Upload screenshot didukung di private Storage bucket melalui policy, tetapi UI uploader belum diselesaikan.
- Audit log disediakan dan RPC transaksi/settlement menulis audit. Editing transaksi historis sengaja tidak disediakan agar ledger immutable.
- Grafik historis memerlukan pemanggilan terjadwal `capture_balance_snapshots()`; chart dashboard belum menampilkan data historis.

## Scripts
- `npm run dev`
- `npm run typecheck`
- `npm run lint`
- `npm run build`

## Security notes
RLS aktif pada seluruh tabel user-owned. RPC memakai `auth.uid()` dan `security definer` dengan `search_path` tetap. Browser hanya menggunakan anon/publishable key. Storage screenshot bersifat private, dibatasi folder UID dan ukuran 10 MB. Buat owner dari Supabase Dashboard, bukan public signup.
