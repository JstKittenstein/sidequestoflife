"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import { idr } from "@/lib/format";
import { fetchModal } from "@/lib/modal";
import { hitung, loadPct, type Row } from "@/lib/risk";

export function Harian() {
  const [data, setData] = useState<ReturnType<typeof hitung> | null>(null);
  const [failed, setFailed] = useState(false);
  const [move, setMove] = useState(0);
  useEffect(() => {
    (async () => {
      const sb = createClient();
      const { data: { user } } = await sb.auth.getUser();
      if (!user) return;
      const [a, s, r, m] = await Promise.all([
        sb.from("accounts").select("balance").eq("user_id", user.id).eq("account_type", "betting").single(),
        sb.from("bet_slips").select("stake,status,net_result,settled_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1000),
        sb.from("risk_limits").select("*").eq("user_id", user.id).maybeSingle(),
        fetchModal(user.id).catch(() => null),
      ]);
      if (a.error || s.error || r.error || !m) { setFailed(true); return; }
      setData(hitung(s.data as Row[], Number(a.data.balance), r.data ?? {}, loadPct(), m.capitalLeft + m.pending));
      setMove(loadPct().move);
    })();
  }, []);
  if (failed) return <div className="notice" role="alert"><span>Info batas risiko gagal dimuat. Muat ulang halaman.</span></div>;
  if (!data) return null;
  const { today, target, periods } = data;
  const limit = periods[0].limit;
  const kena = today < 0 && -today >= limit;

  const pindah = Math.floor((Math.max(0, today) * move) / 100);

  const bar = (label: string, nilai: number, batas: number, tone: string) => {
    const isi = batas > 0 ? Math.min(100, (nilai / batas) * 100) : 0;
    return (
      <div style={{ margin: "14px 0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 4 }}>
          <span>{label} {batas > 0 ? Math.floor((nilai / batas) * 100) : 0}%</span>
          <b className="num">{idr(nilai)} / {idr(batas)}</b>
        </div>
        <div className={tone} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(isi)}
          style={{ height: 14, borderRadius: 999, overflow: "hidden", marginTop: 6, background: "rgba(128,128,128,.22)" }}>
          <div style={{ width: `${isi}%`, height: "100%", borderRadius: 999, background: "currentColor", transition: "width .4s" }} />
        </div>
      </div>
    );
  };

  return (
    <section className="panel saldo">
      <h2>Hari ini</h2>
      <strong className={today > 0 ? "positive" : today < 0 ? "negative" : ""}>{idr(today)}</strong>
      {bar("Keuntungan", Math.max(0, today), target, "positive")}
      {bar("Kerugian", Math.max(0, -today), limit, "negative")}
      {today > 0 && (
        <dl className="rows">
          <div><dt>Pindah ke modal ({move}%)</dt><dd>{idr(pindah)}</dd></div>
          <div><dt>Tarik</dt><dd>{idr(today - pindah)}</dd></div>
        </dl>
      )}
      {kena && <p role="alert" className="negative">Batas rugi harian kena. Stop dulu.</p>}
    </section>
  );
}
