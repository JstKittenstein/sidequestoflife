"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase";
import { PageHeader } from "@/components/page-header";
import { useAuthData } from "@/components/data-pages";
import { defaults, loadPct, type Pct } from "@/lib/risk";

const persen = { target: "Target untung harian (%)", loss: "Batas rugi harian (%)", stake: "Maks. per slip (%)", move: "Keuntungan harian yang pindah ke modal (%)" };
export function RiskPage() {
  const { user } = useAuthData();
  const [pct, setPct] = useState<Pct>(defaults);
  useEffect(() => { setPct(loadPct()); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) { toast.error("Login dulu untuk menyimpan."); return; }
    // Kosongkan batas rupiah lama supaya hitungan murni dari persen.
    const { error } = await createClient().from("risk_limits").upsert({ user_id: user, daily_loss_limit: null, weekly_loss_limit: null, monthly_loss_limit: null, maximum_stake: null, maximum_pending_exposure: null }, { onConflict: "user_id" });
    if (error) { toast.error(error.message); return; }
    try { localStorage.setItem("harian", JSON.stringify(pct)); } catch {}
    toast.success("Batas risiko disimpan");
  }

  return (
    <>
      <PageHeader title="Batas risiko" subtitle="Target dan batas harian, dalam persen dari modal. Hasilnya tampil di Overview." />
      <section className="panel narrow">
        <form className="form-grid" onSubmit={save}>
          {(Object.keys(persen) as (keyof Pct)[]).map((k) => (
            <label className="field" key={k}>{persen[k]}
              <input className="input" type="number" min="0" max="100" step="any" value={pct[k]} onChange={(e) => setPct((o) => ({ ...o, [k]: Math.min(100, Math.max(0, Number(e.target.value) || 0)) }))} />
            </label>
          ))}
          <button className="btn full">Simpan batas risiko</button>
        </form>
      </section>
    </>
  );
}
