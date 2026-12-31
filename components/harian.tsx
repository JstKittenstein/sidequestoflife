"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import { idr } from "@/lib/format";
import { hitung, loadPct, type Row } from "@/lib/risk";

export function Harian() {
  const [data, setData] = useState<ReturnType<typeof hitung> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    (async () => {
      const sb = createClient();
      const { data: { user } } = await sb.auth.getUser();
      if (!user) return;
      const [a, s, r] = await Promise.all([
        sb.from("accounts").select("balance,modal").eq("user_id", user.id).eq("account_type", "betting").single(),
        sb.from("bet_slips").select("stake,status,net_result,settled_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1000),
        sb.from("risk_limits").select("*").eq("user_id", user.id).maybeSingle(),
      ]);
      if (a.error || s.error || r.error) { setFailed(true); return; }
      setData(hitung(s.data as Row[], Number(a.data.balance), r.data ?? {}, loadPct(), Number(a.data.modal)));
    })();
  }, []);
  if (failed) return <div className="notice" role="alert"><span>Info batas risiko gagal dimuat. Muat ulang halaman.</span></div>;
  if (!data) return null;
  const { capital, profit, today, target, periods, maxStake, maxPending, pending, perDay, status } = data;

  return (
    <section className="panel saldo">
      <h2>Hari ini</h2>
      <strong className={today > 0 ? "positive" : today < 0 ? "negative" : ""}>{idr(today)}</strong>
      <progress max={target || 1} value={Math.max(0, today)} aria-label="Progres target" />
      <p role="status">{status}</p>
      <dl className="rows">
        <div><dt>Modal (dasar hitungan)</dt><dd>{idr(capital)}</dd></div>
        <div><dt>Keuntungan</dt><dd>{idr(profit)}</dd></div>
        <div><dt>Target untung hari ini</dt><dd>{idr(target)}</dd></div>
        <div><dt>Kurang dari target</dt><dd>{idr(Math.max(0, target - today))}</dd></div>
        {periods.map((p) => <div key={p.label}><dt>Rugi hari ini / batas</dt><dd>{idr(p.used)} / {idr(p.limit)}</dd></div>)}
        {maxPending != null && <div><dt>Stake menunggu (terpakai / batas)</dt><dd>{idr(pending)} / {idr(maxPending)}</dd></div>}
        <div><dt>Maks. slip berikutnya</dt><dd>{idr(maxStake)}</dd></div>
      </dl>
      <Link href="/risk">Atur batas risiko</Link>
      <details>
        <summary>7 hari terakhir</summary>
        <dl className="rows">{[...perDay].sort().reverse().slice(0, 7).map(([d, n]) => <div key={d}><dt>{d}</dt><dd className={n < 0 ? "negative" : "positive"}>{idr(n)}</dd></div>)}</dl>
      </details>
    </section>
  );
}
