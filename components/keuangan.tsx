"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import { fetchModal } from "@/lib/modal";
import { idr } from "@/lib/format";

export function Keuangan() {
  const [d, setD] = useState<Awaited<ReturnType<typeof fetchModal>> | null>(null);
  const [note, setNote] = useState("Menghitung…");
  const [time, setTime] = useState("");
  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const { data: { user } } = await createClient().auth.getUser();
        if (!user) return setNote("Login dulu buat cek keuangan.");
        const next = await fetchModal(user.id);
        if (live) { setD(next); setTime(new Date().toLocaleTimeString("id-ID")); }
      } catch { if (live) setNote("Gagal dihitung, coba muat ulang."); }
    };
    load();
    const id = setInterval(() => { if (!document.hidden) load(); }, 15000);
    document.addEventListener("visibilitychange", load);
    return () => { live = false; clearInterval(id); document.removeEventListener("visibilitychange", load); };
  }, []);
  return (
    <section className="panel">
      <h2>Cek keuangan</h2>
      {d ? (
        <>
          <h3>Real time</h3>
          <dl className="rows">
            <div><dt>Modal bersih (sisa di wallet)</dt><dd>{idr(d.capitalLeft)}</dd></div>
            <div><dt>Keuntungan bersih (belum ditarik)</dt><dd>{idr(d.profitLeft)}</dd></div>
            <div><dt>Stake menunggu hasil</dt><dd>{idr(d.pending)}</dd></div>
          </dl>
          <h3>All time</h3>
          <dl className="rows">
            <div><dt>Modal bersih (total deposit)</dt><dd>{idr(d.deposit)}</dd></div>
            <div><dt>{d.netProfit < 0 ? "Rugi bersih" : "Keuntungan bersih"}</dt><dd>{idr(d.netProfit)}</dd></div>
          </dl>
          <p className="meta">Diperbarui {time}, otomatis tiap 15 detik.</p>
        </>
      ) : <p className="muted">{note}</p>}
    </section>
  );
}
