# Architecture notes

- `accounts.balance` adalah saldo operasional yang diubah oleh RPC server-side.
- `transactions` adalah header aktivitas; `ledger_entries` adalah pasangan debit/credit yang wajib seimbang.
- Deposit/withdrawal memindahkan saldo antar wallet dan bukan P/L.
- Stake mengurangi saldo betting dan merekam pending exposure; tidak langsung dianggap loss.
- Settlement dikunci dengan `SELECT ... FOR UPDATE`, memeriksa status pending, dan menyimpan hasil dalam satu transaksi PostgreSQL.
- `bet_legs` memiliki relasi satu-ke-banyak dengan `bet_slips`; tidak ada asumsi satu slip satu pertandingan.
- Data user dilindungi RLS berdasarkan `auth.uid()`.
