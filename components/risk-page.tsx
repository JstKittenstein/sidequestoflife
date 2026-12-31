"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase";
import { PageHeader } from "@/components/page-header";
import { useAuthData } from "@/components/data-pages";
import { defaults, loadPct, type Pct } from "@/lib/risk";

const rupiah = {
  daily_loss_limit: "Batas rugi harian",
  weekly_loss_limit: "Batas rugi mingguan",
  monthly_loss_limit: "Batas rugi bulanan",
  maximum_stake: "Stake maksimum",
  maximum_pending_exposure: "Total stake menunggu maksimum",
};
const persen = { target: "Target untung harian (%)", loss: "Batas rugi harian (%)", stake: "Maks. per slip (%)" };
type Key = keyof typeof rupiah;
const kosong = Object.fromEntries(Object.keys(rupiah).map((k) => [k, ""])) as Record<Key, string>;

export function RiskPage() {
  const { user } = useAuthData();
  const [values, setValues] = useState(kosong);
  const [pct, setPct] = useState<Pct>(defaults);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => { setPct(loadPct()); }, []);
  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data, error } = await createClient().from("risk_limits").select("*").eq("user_id", user).maybeSingle();
      if (error) { toast.error(error.message); return; }
      if (data) setValues(Object.fromEntries(Object.keys(rupiah).map((k) => [k, String(data[k] ?? "")])) as Record<Key, string>);
      setLoaded(true);
    })();
  }, [user]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) { toast.error("Login dulu untuk menyimpan."); return; }
    const payload = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === "" ? null : Number(v)]));
    const { error } = await createClient().from("risk_limits").upsert({ user_id: user, ...payload }, { onConflict: "user_id" });
    if (error) { toast.error(error.message); return; }
    try { localStorage.setItem("harian", JSON.stringify(pct)); } catch {}
    toast.success("Batas risiko disimpan");
  }

  return (
    <>
      <PageHeader title="Batas risiko" subtitle="Semua pengaturan batas. Hasilnya tampil di Overview." />
      <section className="panel narrow">
        <form className="form-grid" onSubmit={save}>
          {(Object.keys(rupiah) as Key[]).map((k) => (
            <label className="field" key={k}>{rupiah[k]} (Rp, opsional)
              <input className="input" type="number" min="0" value={values[k]} onChange={(e) => setValues((o) => ({ ...o, [k]: e.target.value }))} />
            </label>
          ))}
          {(Object.keys(persen) as (keyof Pct)[]).map((k) => (
            <label className="field" key={k}>{persen[k]}
              <input className="input" type="number" min="0" max="100" value={pct[k]} onChange={(e) => setPct((o) => ({ ...o, [k]: Math.min(100, Math.max(0, Number(e.target.value) || 0)) }))} />
            </label>
          ))}
          <p className="muted field full">Batas rugi harian dalam rupiah menggantikan yang persen. Untuk maks. per slip, angka terkecil yang dipakai.</p>
          <button className="btn full" disabled={!!user && !loaded}>Simpan batas risiko</button>
        </form>
      </section>
    </>
  );
}
