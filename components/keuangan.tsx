"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import { fetchModal } from "@/lib/modal";
import { idr } from "@/lib/format";

export function Keuangan() {
  const [d, setD] = useState<Awaited<ReturnType<typeof fetchModal>> | null>(null);
  const [note, setNote] = useState("Menghitung…");
  useEffect(() => {
    (async () => {
      try {
        const { data: { user } } = await createClient().auth.getUser();
        if (!user) return setNote("Login dulu buat cek keuangan.");
        setD(await fetchModal(user.id));
      } catch { setNote("Gagal dihitung, coba muat ulang."); }
    })();
  }, []);
  return (
    <section className="panel">
      <h2>Cek keuangan</h2>
      {d ? (
        <>
          <dl className="rows">
            <div><dt>Sisa modal di wallet</dt><dd>{idr(d.capitalLeft)}</dd></div>
            <div><dt>Sisa keuntungan (belum ditarik)</dt><dd>{idr(d.profitLeft)}</dd></div>
            <div><dt>Keuntungan sudah ditarik</dt><dd>{idr(d.profitTaken)}</dd></div>
            <div><dt>Modal belum balik &amp; tidak ada di saldo</dt><dd>{idr(d.shortfall)}</dd></div>
          </dl>
          <p className="muted">Total deposit {idr(d.deposit)}, total ditarik {idr(d.withdrawn)}. Penarikan dihitung balik modal dulu. Stake yang masih menunggu belum masuk saldo.</p>
        </>
      ) : <p className="muted">{note}</p>}
    </section>
  );
}
