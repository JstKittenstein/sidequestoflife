"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import { idr } from "@/lib/format";

type Row = { stake: number; status: string; net_result: number | null; settled_at: string | null };
const day = (d: string | Date) => new Date(d).toLocaleDateString("sv-SE"); // YYYY-MM-DD waktu lokal
const defaults = { target: 10, loss: 10, stake: 5 };

export function Harian() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [wallet, setWallet] = useState(0);
  const [cfg, setCfg] = useState(defaults);
  useEffect(() => {
    try { setCfg({ ...defaults, ...JSON.parse(localStorage.getItem("harian") ?? "{}") }); } catch {}
    (async () => {
      const sb = createClient();
      const { data: { user } } = await sb.auth.getUser();
      if (!user) return;
      const [a, s] = await Promise.all([
        sb.from("accounts").select("balance").eq("user_id", user.id).eq("account_type", "betting").single(),
        sb.from("bet_slips").select("stake,status,net_result,settled_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1000),
      ]);
      if (a.error || s.error) return;
      setWallet(Number(a.data.balance)); setRows(s.data as Row[]);
    })();
  }, []);
  if (!rows) return null;

  const perDay = new Map<string, number>();
  for (const r of rows) if (r.settled_at) perDay.set(day(r.settled_at), (perDay.get(day(r.settled_at)) ?? 0) + Number(r.net_result ?? 0));
  const today = perDay.get(day(new Date())) ?? 0;
  const pending = rows.filter((r) => r.status === "pending").reduce((n, r) => n + Number(r.stake), 0);
  const base = Math.max(0, wallet + pending - today); // saldo awal hari (perkiraan)
  const target = (base * cfg.target) / 100, limit = (base * cfg.loss) / 100, maxStake = (base * cfg.stake) / 100;
  const room = Math.max(0, limit + today - pending); // sisa rugi yang masih boleh
  const status = today <= -limit && limit > 0 ? "🛑 Batas rugi kena. Stop dulu, lanjut besok." : today >= target && target > 0 ? "🎉 Target tercapai. Amanin, stop dulu." : room <= 0 ? "⏳ Tunggu slip pending selesai." : "Masih dalam batas. Nggak ada target juga nggak apa-apa.";

  const set = (k: keyof typeof defaults, v: number) => {
    const next = { ...cfg, [k]: Math.min(100, Math.max(0, v || 0)) };
    setCfg(next);
    try { localStorage.setItem("harian", JSON.stringify(next)); } catch {}
  };

  return (
    <section className="panel saldo">
      <h2>Hari ini</h2>
      <strong className={today > 0 ? "positive" : today < 0 ? "negative" : ""}>{idr(today)}</strong>
      <progress max={target || 1} value={Math.max(0, today)} aria-label="Progres target" />
      <p role="status">{status}</p>
      <dl className="rows">
        <div><dt>Target untung</dt><dd>{idr(target)}</dd></div>
        <div><dt>Batas rugi</dt><dd>{idr(limit)}</dd></div>
        <div><dt>Maks. per slip</dt><dd>{idr(Math.min(maxStake, room))}</dd></div>
      </dl>
      <details>
        <summary>Atur persentase</summary>
        <div className="period">
          {([["target", "Target %"], ["loss", "Rugi %"], ["stake", "Per slip %"]] as const).map(([k, l]) => (
            <label key={k} className="field">{l}<input className="input" type="number" min="0" max="100" value={cfg[k]} onChange={(e) => set(k, Number(e.target.value))} /></label>
          ))}
        </div>
      </details>
      <details>
        <summary>7 hari terakhir</summary>
        <dl className="rows">{[...perDay].sort().reverse().slice(0, 7).map(([d, n]) => <div key={d}><dt>{d}</dt><dd className={n < 0 ? "negative" : "positive"}>{idr(n)}</dd></div>)}</dl>
      </details>
    </section>
  );
}
