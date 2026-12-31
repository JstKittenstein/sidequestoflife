"use client";
import { useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase";
import { errorMessage } from "@/lib/error";
import { parseMatch } from "@/lib/stats";
import type { Leg, Slip } from "@/lib/types";

type Row = { key: string; id?: string; match: string; market: string; selection: string; odds: string; locked: boolean };
const emptyRow = (): Row => ({ key: crypto.randomUUID(), match: "", market: "", selection: "", odds: "", locked: false });
const markets = ["1X2", "Double chance", "Over/Under", "Both teams to score", "Handicap", "Correct score"];

export function SlipForm({ user, slip, legs, onDone }: { user: string | null; slip: Slip | null; legs: Leg[]; onDone: () => void }) {
  const [platform, setPlatform] = useState(slip?.platform ?? "");
  const [stake, setStake] = useState(slip ? String(slip.stake) : "");
  const [manualOdds, setManualOdds] = useState<string | null>(slip ? String(slip.total_odds) : null);
  const [rows, setRows] = useState<Row[]>(() => legs.map((l) => ({ key: l.id, id: l.id, match: `${l.home_team} vs ${l.away_team}`, market: l.market ?? "", selection: l.selection ?? "", odds: String(l.odds ?? ""), locked: l.status !== "pending" })));
  const [busy, setBusy] = useState(false);

  const product = rows.length && rows.every((r) => Number(r.odds) >= 1) ? Number(rows.reduce((n, r) => n * Number(r.odds), 1).toFixed(4)) : null;
  const totalOdds = manualOdds ?? (product === null ? "" : String(product));
  const change = (key: string, patch: Partial<Row>) => setRows((old) => old.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return void toast.error("Login dulu untuk menyimpan slip.");
    const payload = [];
    for (const [i, r] of rows.entries()) {
      const teams = parseMatch(r.match);
      if (!teams) return void toast.error(`Pertandingan ${i + 1}: tulis dengan format "Arsenal vs Fulham".`);
      payload.push({ id: r.id ?? null, home_team: teams[0], away_team: teams[1], market: r.market, selection: r.selection, odds: Number(r.odds) });
    }
    setBusy(true);
    try {
      const sb = createClient();
      const { data, error } = slip
        ? await sb.rpc("update_bet_slip", { p_slip_id: slip.id, p_platform: platform, p_total_odds: Number(totalOdds), p_legs: payload })
        : await sb.rpc("create_bet_slip_with_legs", { p_platform: platform, p_stake: Number(stake), p_total_odds: Number(totalOdds), p_legs: payload, p_notes: null });
      if (error) throw error;
      toast.success(slip ? `${slip.reference} diperbarui` : `${String(data)} dibuat`);
      if (!slip) {
        setPlatform("");
        setStake("");
        setManualOdds(null);
        setRows([]);
      }
      onDone();
    } catch (e) {
      toast.error(errorMessage(e, "Slip gagal disimpan. Coba lagi."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>{slip ? `Edit ${slip.reference}` : "Slip baru"}</h2>
      <form className="form-grid" onSubmit={save}>
        <label className="field">Platform<input required className="input" value={platform} onChange={(e) => setPlatform(e.target.value)} /></label>
        <label className="field">Stake (IDR)<input required min="1" type="number" className="input" value={stake} disabled={!!slip} onChange={(e) => setStake(e.target.value)} /></label>
        <datalist id="markets">{markets.map((m) => <option key={m} value={m} />)}</datalist>
        {rows.map((r, i) => (
          <fieldset className="leg full" key={r.key} disabled={r.locked}>
            <legend>Pertandingan {i + 1}{r.locked ? " (sudah ada hasil)" : ""}</legend>
            <label className="field">Match<input required placeholder="Arsenal vs Fulham" className="input" value={r.match} onChange={(e) => change(r.key, { match: e.target.value })} /></label>
            <label className="field">Market<input list="markets" placeholder="1X2" className="input" value={r.market} onChange={(e) => change(r.key, { market: e.target.value })} /></label>
            <label className="field">Bet / selection<input required placeholder="Arsenal Win" className="input" value={r.selection} onChange={(e) => change(r.key, { selection: e.target.value })} /></label>
            <label className="field">Odds<input required min="1" step="0.0001" type="number" className="input" value={r.odds} onChange={(e) => change(r.key, { odds: e.target.value })} /></label>
            {!r.locked && <button type="button" className="btn secondary" onClick={() => setRows((old) => old.filter((x) => x.key !== r.key))}>Hapus pertandingan</button>}
          </fieldset>
        ))}
        <button type="button" className="btn secondary full" onClick={() => setRows((old) => [...old, emptyRow()])}>Tambah pertandingan</button>
        <label className="field full">Total odds<input required min="1" step="0.0001" type="number" className="input" value={totalOdds} onChange={(e) => setManualOdds(e.target.value)} /></label>
        {product !== null && manualOdds !== null && Number(manualOdds) !== product && (
          <button type="button" className="btn secondary full" onClick={() => setManualOdds(null)}>Pakai hasil kali odds: {product}</button>
        )}
        <button className="btn" disabled={busy}>{busy ? "Menyimpan…" : slip ? "Simpan perubahan" : "Buat slip"}</button>
        {slip && <button type="button" className="btn secondary" onClick={onDone}>Batal edit</button>}
      </form>
      <p className="muted">ID slip dibuat otomatis. Total odds terisi dari hasil kali odds, dan bisa kamu sesuaikan dengan angka di platform.{slip ? " Stake tidak bisa diubah karena saldonya sudah dipotong." : ""}</p>
    </section>
  );
}
