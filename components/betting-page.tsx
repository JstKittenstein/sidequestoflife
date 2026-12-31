"use client";
import { halfPayout, isHalf, isHalfLoss } from "@/components/status";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase";
import { dateID, idr } from "@/lib/format";
import { errorMessage } from "@/lib/error";
import { fetchSlipsAndLegs } from "@/lib/fetch-slips";
import { PageHeader } from "@/components/page-header";
import { SlipForm } from "@/components/slip-form";
import { Status, statusLabel } from "@/components/status";
import { useAuthData } from "@/components/data-pages";
import type { Leg, LegStatus, Slip } from "@/lib/types";

/** Mirrors set_leg_status in the database, to warn before money moves. */
function settlementPreview(slip: Slip, legs: Leg[]): string | null {
  if (slip.status !== "pending") return null;
  if (legs.some((l) => l.status === "lost")) return `Slip akan ditutup KALAH. Stake ${idr(slip.stake)} hilang.`;
  if (legs.some((l) => l.status === "pending")) return null;
  if (!legs.some((l) => l.status === "won")) return `Slip akan ditutup VOID. Stake ${idr(slip.stake)} kembali.`;
  const voided = legs.filter((l) => l.status !== "won").reduce((n, l) => n * Number(l.odds ?? 1), 1);
  return `Slip akan ditutup MENANG dengan payout sekitar ${idr((Number(slip.stake) * Number(slip.total_odds)) / voided)}.`;
}

export function BettingPage() {
  const { ready, user } = useAuthData();
  const [slips, setSlips] = useState<Slip[]>([]);
  const [legs, setLegs] = useState<Leg[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const data = await fetchSlipsAndLegs(user);
      setSlips(data.slips);
      setLegs(data.legs);
    } catch (e) {
      toast.error(errorMessage(e, "Slip gagal dimuat."));
    }
  }, [user]);
  useEffect(() => {
    load();
  }, [load]);

  async function setLegStatus(slip: Slip, leg: Leg, status: LegStatus) {
    const next = legs.filter((l) => l.slip_id === slip.id).map((l) => (l.id === leg.id ? { ...l, status } : l));
    const warning = settlementPreview(slip, next);
    if (warning && !confirm(`${warning}\nHasil ini tidak bisa dibatalkan. Lanjutkan?`)) return;
    setSaving(true);
    const { error } = await createClient().rpc("set_leg_status", { p_leg_id: leg.id, p_status: status });
    if (error) toast.error(error.message);
    else toast.success("Status pertandingan tersimpan");
    await load();
    setSaving(false);
  }

  async function settle(slip: Slip, status: "won" | "lost" | "void" | "cashout") {
    const value = prompt(
      status === "won" ? "Masukkan actual payout (IDR):" : status === "cashout" ? "Masukkan nominal cashout diterima (IDR):" : "Nominal payout (isi 0 jika tidak ada):",
      status === "won" ? String(slip.potential_payout) : "0",
    );
    if (value === null) return;
    const { error } = await createClient().rpc("settle_bet_slip", { p_slip_id: slip.id, p_status: status, p_actual_payout: Number(value) });
    if (error) toast.error(error.message);
    else {
      toast.success("Settlement tersimpan");
      await load();
    }
  }

  async function settleHalf(slip: Slip, win: boolean) {
    const payout = win ? halfPayout(slip) : Math.round(Number(slip.stake) * 50) / 100;
    if (!confirm(`${win ? "Menang" : "Kalah"} setengah: payout Rp${payout.toLocaleString("id-ID")}. Simpan?`)) return;
    const { error } = await createClient().rpc("settle_bet_slip", { p_slip_id: slip.id, p_status: win ? "won" : "cashout", p_actual_payout: payout });
    if (error) toast.error(error.message);
    else {
      toast.success("Settlement tersimpan");
      await load();
    }
  }

  const editSlip = slips.find((s) => s.id === editing) ?? null;

  return (
    <>
      <PageHeader title="Betting" subtitle="Catat slip, isi pertandingannya, lalu tandai hasilnya." />
      <SlipForm key={editSlip?.id ?? "new"} user={user} slip={editSlip} legs={editSlip ? legs.filter((l) => l.slip_id === editSlip.id) : []} onDone={() => { setEditing(null); load(); }} />
      <p className="muted">Satu pertandingan kalah membuat slip kalah. Void dihitung dengan odds 1. Slip menang kalau semua pertandingan selain void menang.</p>
      <h2>Riwayat slip</h2>
      {!slips.length && (
        <section className="panel">
          <div className="empty">{ready && !user ? <a href="/settings">Login untuk melihat slip</a> : <><b>Belum ada slip</b><span className="muted">Isi form Slip baru untuk mulai mencatat.</span></>}</div>
        </section>
      )}
      {slips.map((slip) => {
        const own = legs.filter((l) => l.slip_id === slip.id);
        return (
          <section className="panel flush" key={slip.id}>
            <div className="panel-head">
              <div><b>{slip.reference}</b><div className="meta">{slip.platform} · {dateID(slip.created_at)}</div></div>
              <Status value={slip.status} half={isHalf(slip)} halfLoss={isHalfLoss(slip)} />
            </div>
            <div className="panel-head">
              <span className="muted">Stake {idr(slip.stake)} · odds {Number(slip.total_odds)} · {slip.status === "pending" ? "potensi" : "payout"} {idr(slip.actual_payout ?? slip.potential_payout)}</span>
            </div>
            {own.length ? (
              <div className="table-wrap"><table>
                <thead><tr><th>Match</th><th>Market</th><th>Bet</th><th className="num">Odds</th><th>Status</th></tr></thead>
                <tbody>{own.map((leg) => {
                  const locked = slip.status !== "pending" && leg.status !== "pending";
                  return (
                    <tr key={leg.id}>
                      <td>{leg.home_team} vs {leg.away_team}</td><td>{leg.market ?? "—"}</td><td>{leg.selection}</td><td className="num">{Number(leg.odds)}</td>
                      <td>
                        <select className="input" aria-label={`Status ${leg.home_team} vs ${leg.away_team}`} value={leg.status} disabled={locked || saving} onChange={(e) => setLegStatus(slip, leg, e.target.value as LegStatus)}>
                          {(["pending", "won", "lost", "void"] as const).map((s) => <option key={s} value={s}>{statusLabel[s]}</option>)}
                          {leg.status === "push" && <option value="push">Push</option>}
                        </select>
                      </td>
                    </tr>
                  );
                })}</tbody>
              </table></div>
            ) : (
              <div className="empty"><span className="muted">Belum ada isi pertandingan.</span></div>
            )}
            {slip.status === "pending" && (
              <div className="slip-actions">
                <button className="btn secondary" onClick={() => { setEditing(slip.id); window.scrollTo({ top: 0 }); }}>Edit isi slip</button>
                <span className="muted">Tutup manual:</span>
                {(["won", "lost", "void", "cashout"] as const).map((s) => <button key={s} className="btn secondary" onClick={() => settle(slip, s)}>{statusLabel[s]}</button>)}
                <button className="btn secondary" onClick={() => settleHalf(slip, true)}>Menang ½</button>
                <button className="btn secondary" onClick={() => settleHalf(slip, false)}>Kalah ½</button>
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
