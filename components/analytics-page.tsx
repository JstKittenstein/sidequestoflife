"use client";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { idr } from "@/lib/format";
import { errorMessage } from "@/lib/error";
import { fetchSlipsAndLegs } from "@/lib/fetch-slips";
import { groupLegs, legWinRate, monthly, percent, slipWinRate, tally } from "@/lib/stats";
import { PageHeader } from "@/components/page-header";
import { statusLabel } from "@/components/status";
import { useAuthData } from "@/components/data-pages";
import type { Leg, Slip } from "@/lib/types";

function Breakdown({ title, column, rows }: { title: string; column: string; rows: ReturnType<typeof groupLegs> }) {
  return (
    <section className="panel flush">
      <div className="panel-head"><h2>{title}</h2></div>
      {rows.length ? (
        <div className="table-wrap scroll"><table>
          <thead><tr><th>{column}</th><th className="num">Dipilih</th><th className="num">Menang</th><th className="num">Kalah</th><th className="num">Win rate</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.name}><td>{r.name}</td><td className="num">{r.total}</td><td className="num">{r.won}</td><td className="num">{r.lost}</td><td className="num">{percent(legWinRate(r))}</td></tr>)}</tbody>
        </table></div>
      ) : (
        <div className="empty"><span className="muted">Belum ada data pertandingan.</span><a href="/betting">Buat slip</a></div>
      )}
    </section>
  );
}

export function AnalyticsPage() {
  const { ready, user } = useAuthData();
  const [allSlips, setSlips] = useState<Slip[]>([]);
  const [allLegs, setLegs] = useState<Leg[]>([]);
  useEffect(() => {
    if (!user) return;
    fetchSlipsAndLegs(user)
      .then((d) => { setSlips(d.slips); setLegs(d.legs); })
      .catch((e: unknown) => toast.error(errorMessage(e, "Analytics gagal dimuat.")));
  }, [user]);

  const [mode, setMode] = useState<"all" | "month">("all");
  const [picked, setPicked] = useState("");
  const keyOf = (date: string) => { const x = new Date(date); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`; };
  const months = [...new Set([keyOf(new Date().toISOString()), ...allSlips.map((s) => keyOf(s.created_at))])].sort().reverse();
  const month = picked || months[0];
  const slips = mode === "all" ? allSlips : allSlips.filter((s) => keyOf(s.created_at) === month);
  const ids = new Set(slips.map((s) => s.id));
  const legs = mode === "all" ? allLegs : allLegs.filter((l) => ids.has(l.slip_id));
  const settled = slips.filter((s) => s.status !== "pending");
  const stake = settled.reduce((n, s) => n + Number(s.stake), 0);
  const profit = settled.reduce((n, s) => n + Number(s.net_result ?? 0), 0);
  const t = tally(legs.map((l) => l.status));
  const chart = monthly(slips, legs);
  const stats = [
    ["Leg win rate", percent(legWinRate(t))], ["Slip win rate", percent(slipWinRate(slips))],
    ["Laba/rugi", idr(profit)], ["ROI", stake ? `${((profit / stake) * 100).toFixed(2)}%` : "—"],
  ];
  const counts = [["Pertandingan dipilih", t.total], ["Menang", t.won], ["Kalah", t.lost], ["Void", t.void], ["Menunggu", t.pending]] as const;

  return (
    <>
      <PageHeader title="Analytics" subtitle="Dihitung dari slip dan pertandingan yang tersimpan." />
      {ready && !user && <div className="notice"><span>Kamu belum login.</span><a className="btn secondary" href="/settings">Buka halaman login</a></div>}
      <div className="period">
        <button className={`btn ${mode === "all" ? "" : "secondary"}`} aria-pressed={mode === "all"} onClick={() => setMode("all")}>All time</button>
        <button className={`btn ${mode === "month" ? "" : "secondary"}`} aria-pressed={mode === "month"} onClick={() => setMode("month")}>Monthly</button>
        {mode === "month" && (
          <select aria-label="Pilih bulan" value={month} onChange={(e) => setPicked(e.target.value)}>
            {months.map((m) => <option key={m} value={m}>{new Date(`${m}-01T00:00:00`).toLocaleDateString("id-ID", { month: "long", year: "numeric" })}</option>)}
          </select>
        )}
      </div>
      <div className="stats even">{stats.map(([label, value]) => <div className="stat" key={label}><span className="muted">{label}</span><strong>{value}</strong></div>)}</div>
      <div className="halves">
        <section className="panel">
          <h2>Pertandingan</h2>
          <dl className="rows">{counts.map(([label, n]) => <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}</dl>
        </section>
        <section className="panel">
          <h2>Slip ({slips.length})</h2>
          <dl className="rows">{(Object.keys(statusLabel) as (keyof typeof statusLabel)[]).filter((k) => k !== "push").map((k) => <div key={k}><dt>{statusLabel[k]}</dt><dd>{slips.filter((s) => s.status === k).length}</dd></div>)}</dl>
        </section>
      </div>
      <p className="muted">Leg win rate = menang ÷ (menang + kalah). Slip win rate = slip menang ÷ slip selesai selain void, dan cashout tidak dihitung menang.</p>
      <section className="panel">
        <h2>Win rate bulanan</h2>
        {chart.length ? (
          <div style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ left: -16 }}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => `${Number(v).toFixed(1)}%`} />
                <Legend />
                <Bar dataKey="leg" name="Leg win rate" fill="#b83b66" radius={[6, 6, 0, 0]} />
                <Bar dataKey="slip" name="Slip win rate" fill="#e08f45" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="muted">Grafik muncul setelah ada slip. Bulan mengikuti tanggal slip dibuat.</p>
        )}
      </section>
      <div className="halves">
        <Breakdown title="Per market" column="Market" rows={groupLegs(legs, (l) => [l.market ?? "Tanpa market"])} />
        <Breakdown title="Per tim" column="Tim" rows={groupLegs(legs, (l) => [l.home_team, l.away_team])} />
      </div>
      <p className="muted">Statistik tim menghitung semua pertandingan yang melibatkan tim itu, apa pun pilihan taruhannya.</p>
    </>
  );
}
