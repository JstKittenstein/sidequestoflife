"use client";
import { useEffect, useRef, useState, type PointerEvent as PE } from "react";
import { Cat } from "@/components/cat";
import { fetchSlipsAndLegs } from "@/lib/fetch-slips";
import { fetchModal } from "@/lib/modal";
import { createClient } from "@/lib/supabase";

const tips = ["Catat transaksi di hari yang sama, biar saldo nggak meleset.", "Tentuin batas rugi sebelum mulai, bukan sesudah.", "Jangan ngejar kekalahan. Istirahat dulu, meong.", "Pisahin uang kebutuhan dari betting wallet."];
const rp = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

async function money() {
  try {
    const { data: { user } } = await createClient().auth.getUser();
    if (!user) return "Login dulu buat cek modal.";
    const d = await fetchModal(user.id);
    return `Real time: modal ${rp(d.capitalLeft)}, untung ${rp(d.profitLeft)}. All time: modal ${rp(d.deposit)}, untung/rugi ${rp(d.netProfit)}.`;
  } catch {
    return "Gagal ngecek, coba lagi nanti.";
  }
}

async function report() {
  try {
    const sb = createClient();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return "Login dulu, baru aku bisa bikin laporan.";
    const [a, s] = await Promise.all([
      sb.from("accounts").select("balance").eq("user_id", user.id).eq("account_type", "betting"),
      fetchSlipsAndLegs(user.id),
    ]);
    if (a.error) throw new Error();
    const total = (a.data ?? []).reduce((n, x) => n + Number(x.balance), 0);
    const slips = s.slips;
    const wait = slips.filter((x) => x.status === "pending");
    const profit = slips.filter((x) => x.status !== "pending").reduce((n, x) => n + Number(x.net_result ?? 0), 0);
    return `Saldo betting ${rp(total)}. Laba/rugi all time ${rp(profit)}. ${wait.length} slip menunggu (${rp(wait.reduce((n, x) => n + Number(x.stake), 0))}).${profit < 0 ? " Lagi minus, rem dulu ya." : ""}`;
  } catch {
    return "Datanya gagal diambil, coba lagi nanti.";
  }
}

export function Companion({ dark, onTheme, lofi, onSkin }: { dark: boolean; onTheme: () => void; lofi: boolean; onSkin: () => void }) {
  const el = useRef<HTMLDivElement>(null);
  const pos = useRef({ x: 9999, y: 9999 });
  const free = useRef(false);
  const press = useRef<{ x: number; y: number; ox: number; oy: number; moved: boolean; held: boolean; t: number } | null>(null);
  const [follow, setFollow] = useState(true);
  const [panel, setPanel] = useState(false);
  const [say, setSay] = useState("");
  const [hearts, setHearts] = useState(0);

  useEffect(() => {
    try { setFollow(localStorage.getItem("cat-follow") !== "0"); } catch {}
  }, []);

  // Posisi: di kandang kalau kelihatan, selain itu ngikut di layar.
  useEffect(() => {
    let id = 0;
    const tick = () => {
      const node = el.current;
      if (node) {
        const dock = document.getElementById("cat-dock")?.getBoundingClientRect();
        const home = !!dock && (!follow || (!free.current && dock.bottom > 90 && dock.top < innerHeight - 40));
        const maxX = innerWidth - 88, maxY = innerHeight - 96;
        let { x, y } = pos.current;
        if (home && !press.current?.moved) { x = dock.left + (dock.width - 80) / 2; y = dock.bottom - 86; pos.current = { x: free.current ? x : 9999, y: free.current ? y : 9999 }; }
        else { x = Math.max(8, Math.min(x, maxX)); y = Math.max(72, Math.min(y, maxY)); }
        node.style.transform = `translate3d(${x}px,${y}px,0)`;
        node.style.visibility = follow || home ? "visible" : "hidden";
        node.classList.toggle("glide", !home && !press.current);
        node.classList.toggle("flip-x", x < 240);
        node.classList.toggle("flip-y", y < 300);
      }
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(id);
  }, [follow]);

  useEffect(() => {
    if (!say) return;
    const t = setTimeout(() => setSay(""), 7000);
    return () => clearTimeout(t);
  }, [say]);

  const setMode = (v: boolean) => {
    free.current = false; pos.current = { x: 9999, y: 9999 }; setFollow(v); setPanel(false);
    try { localStorage.setItem("cat-follow", v ? "1" : "0"); } catch {}
  };
  const pat = () => { setHearts((n) => n + 1); setSay("Purrr… makasih udah dielus."); };

  const down = (e: PE<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    press.current = { x: e.clientX, y: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, moved: false, held: false, t: window.setTimeout(() => { if (press.current) { press.current.held = true; setPanel(true); setSay(""); } }, 500) };
  };
  const move = (e: PE) => {
    const p = press.current;
    if (!p || p.held) return;
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8) return;
    clearTimeout(p.t); p.moved = true; free.current = true;
    pos.current = { x: e.clientX - p.ox, y: e.clientY - p.oy };
    if (!follow) { setFollow(true); try { localStorage.setItem("cat-follow", "1"); } catch {} }
  };
  const up = (cancelled = false) => {
    const p = press.current;
    if (!p) return;
    clearTimeout(p.t);
    if (!p.moved && !p.held && !cancelled) pat();
    press.current = null;
  };

  return (
    <div ref={el} className="companion">
      {panel ? (
        <div className="glass cat-panel" role="dialog" aria-label="Kontrol kucing">
          <button onClick={pat}>🐾 Pat pat</button>
          <button onClick={() => { setPanel(false); setSay(tips[Math.floor(Math.random() * tips.length)]); }}>💡 Saran</button>
          <button onClick={async () => { setPanel(false); setSay("Bentar, aku cek dulu…"); setSay(await report()); }}>📊 Laporan</button>
          <button onClick={async () => { setPanel(false); setSay("Bentar, aku hitung dulu…"); setSay(await money()); }}>💰 Cek modal</button>
          <button onClick={() => setMode(!follow)}>{follow ? "🏠 Balik ke dock" : "🚶 Ikutin aku"}</button>
          <button onClick={() => { setPanel(false); onTheme(); }}>{dark ? "🌅 Mode terang" : "🌙 Mode gelap"}</button>
          <button onClick={() => { setPanel(false); onSkin(); }}>{lofi ? "🎀 Tema cute" : "🎧 Tema lofi"}</button>
          <button onClick={() => setPanel(false)}>✕ Tutup</button>
        </div>
      ) : say && <p className="glass cat-say" role="status">{say}</p>}
      {hearts > 0 && <span key={hearts} className="heart" aria-hidden>💗</span>}
      <button className="cat-touch" aria-label="Kucing: ketuk untuk elus, tahan untuk kontrol" onPointerDown={down} onPointerMove={move} onPointerUp={() => up()} onPointerCancel={() => up(true)}
        onContextMenu={(e) => { e.preventDefault(); setPanel(true); }} onClick={(e) => { if (e.detail === 0) setPanel((v) => !v); }}>
        <Cat size={80} />
      </button>
    </div>
  );
}
