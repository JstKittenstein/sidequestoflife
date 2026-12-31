# Deployment guide

1. Download `sidequestoflife.zip` dan extract.
2. Buat repository GitHub baru, lalu push seluruh isi folder (jangan sertakan `.env.local`).
3. Buat project Supabase baru dan tunggu database siap.
4. Buka SQL Editor → New query, paste seluruh `supabase_setup.sql`, lalu Run.
5. Buka Authentication → Users → Add user untuk membuat akun owner. Trigger otomatis membuat dua wallet.
6. Di Vercel pilih Add New → Project dan import repository GitHub.
7. Pada Environment Variables, isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` menggunakan URL dan publishable/anon key project Supabase.
8. Deploy. Build command default `next build` dan install default `npm install`.
9. Buka URL Vercel, masuk Settings, login dengan email/password owner.
10. Verifikasi dua wallet, buat transaksi percobaan, buat slip pending, lalu lakukan settlement percobaan. Periksa ledger di Supabase.

Jangan pernah menaruh `service_role` key di environment variable yang diawali `NEXT_PUBLIC_` atau di source frontend.
