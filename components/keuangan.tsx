"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import { fetchModal } from "@/lib/modal";
import { idr } from "@/lib/format";

export function Keuangan() {
  const [d, setD] = useState<Awaited<ReturnType<typeof fetchModal>> | null>(null);
  const [note, setNote] = useState("Menghitung…");
  const [time, setTime] = useState("");
  const [split, setSplit] = useState(false);
  useEffect(() => { try { setSplit(localStorage.getItem("saldo-mode") === "split"); } catch {} }, []);
  const pick = (v: boolean) => { setSplit(v); try { localStorage.setItem("saldo-mode", v ? "split" : "total"); } catch {} };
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
    <section className="panel saldo">
      <div className="saldo-head">
        <h2>Betting wallet</h2>
        <div className="period">
          <button className={`btn ${split ? "secondary" : ""}`} aria-pressed={!split} onClick={() => pick(false)}>Total</button>
          <button className={`btn ${split ? "" : "secondary"}`} aria-pressed={split} onClick={() => pick(true)}>Dipisah</button>
        </div>
      </div>
      {!d ? <p className="muted">{note}</p> : !split ? (
        <><strong className="saldo-big">{idr(d.capitalLeft + d.profitLeft)}</strong><p className="meta">Total saldo · diperbarui {time}</p></>
      ) : (
        <>
          <div className="saldo-split">
            <div><span className="muted">Modal</span><strong>{idr(d.capitalLeft)}</strong></div>
            <div><span className="muted">Keuntungan</span><strong className="positive">{idr(d.profitLeft)}</strong></div>
          </div>
          <p className="meta">All time: modal {idr(d.deposit)} · {d.netProfit < 0 ? "rugi" : "keuntungan"} {idr(d.netProfit)}</p>
          <p className="meta">Diperbarui {time}</p>
        </>
      )}
    </section>
  );
}
