"use client";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as PE } from "react";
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

// Cari tempat kosong di sekeliling kucing: lingkaran dalam dulu, sisanya ke lingkaran luar.
function layout(cx: number, cy: number, count: number) {
  const size = 58, gap = 10;
  const inside = (x: number, y: number) => cx + x >= size / 2 + 6 && cx + x <= innerWidth - size / 2 - 6 && cy + y >= 72 + size / 2 && cy + y <= innerHeight - size / 2 - 8;
  const at = (r: number, deg: number) => ({ x: Math.cos((deg * Math.PI) / 180) * r, y: Math.sin((deg * Math.PI) / 180) * r });
  const full = Array.from({ length: count }, (_, i) => at(92, -90 + (i * 360) / count));
  if (full.every((p) => inside(p.x, p.y))) return full;
  const out: { x: number; y: number }[] = [];
  for (let r = 88; out.length < count && r < 600; r += size + gap) {
    for (let d = 0; d < 360 && out.length < count; d += 2) {
      const p = at(r, d - 90);
      if (inside(p.x, p.y) && out.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= size + gap)) out.push(p);
    }
  }
  return out;
}

export function Companion({ dark, onTheme }: { dark: boolean; onTheme: () => void }) {
  const el = useRef<HTMLDivElement>(null);
  const pos = useRef({ x: 9999, y: 9999 });
  const free = useRef(false);
  const press = useRef<{ x: number; y: number; ox: number; oy: number; moved: boolean; held: boolean; t: number } | null>(null);
  const [follow, setFollow] = useState(true);
  const [panel, setPanel] = useState(false);
  const [say, setSay] = useState("");
  const [hearts, setHearts] = useState(0);
  const [spots, setSpots] = useState<{ x: number; y: number }[]>([]);

  useEffect(() => {
    if (!panel) return;
    // Pantau posisi kucing tiap frame: bola ikut nyusun ulang saat digeser, meluncur, atau layar diputar.
    let id = 0, last = "";
    const watch = () => {
      const r = el.current?.getBoundingClientRect();
      const key = r ? `${Math.round(r.left)},${Math.round(r.top)},${innerWidth},${innerHeight}` : "";
      if (r && key !== last) { last = key; setSpots(layout(r.left + 40, r.top + 40, 7)); }
      id = requestAnimationFrame(watch);
    };
    watch();
    const outside = (e: Event) => { if (!el.current?.contains(e.target as Node)) setPanel(false); };
    const close = () => setPanel(false);
    document.addEventListener("pointerdown", outside, true);
    addEventListener("scroll", close);
    return () => { cancelAnimationFrame(id); document.removeEventListener("pointerdown", outside, true); removeEventListener("scroll", close); };
  }, [panel]);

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
    if (!p) return;
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8) return;
    clearTimeout(p.t); p.moved = true; free.current = true;
    let x = e.clientX - p.ox, y = e.clientY - p.oy;
    // Magnet kandang: makin dekat makin ketarik, di jarak dekat langsung nempel.
    const node = document.getElementById("cat-dock");
    let near = false;
    if (node) {
      const d = node.getBoundingClientRect();
      const tx = d.left + (d.width - 80) / 2, ty = d.bottom - 86;
      const dist = Math.hypot(tx - x, ty - y);
      if (dist < 140) {
        near = true;
        const k = dist < 60 ? 1 : ((140 - dist) / 80) ** 2;
        x += (tx - x) * k; y += (ty - y) * k;
      }
      if (near && !node.classList.contains("magnet")) navigator.vibrate?.(12);
      node.classList.toggle("magnet", near);
    }
    pos.current = { x, y };
    if (!follow) { setFollow(true); try { localStorage.setItem("cat-follow", "1"); } catch {} }
  };
  const up = (cancelled = false) => {
    const p = press.current;
    if (!p) return;
    clearTimeout(p.t);
    if (!p.moved && !p.held && !cancelled) pat();
    const node = document.getElementById("cat-dock");
    if (node?.classList.contains("magnet")) {
      node.classList.remove("magnet");
      free.current = false; pos.current = { x: 9999, y: 9999 };
      setSay("Pulang ke kandang, meong!");
    }
    press.current = null;
  };

  return (
    <div ref={el} className="companion">
      {panel ? (
        <div className="orbs" role="dialog" aria-label="Kontrol kucing">
          {([
            ["🐾", "Pat", () => { setPanel(false); pat(); }],
            ["💡", "Saran", () => { setPanel(false); setSay(tips[Math.floor(Math.random() * tips.length)]); }],
            ["📊", "Laporan", async () => { setPanel(false); setSay("Bentar, aku cek dulu…"); setSay(await report()); }],
            ["💰", "Modal", async () => { setPanel(false); setSay("Bentar, aku hitung dulu…"); setSay(await money()); }],
            [follow ? "🏠" : "🚶", follow ? "Dock" : "Ikut", () => setMode(!follow)],
            [dark ? "🌅" : "🌙", dark ? "Terang" : "Gelap", () => { setPanel(false); onTheme(); }],
            ["✕", "Tutup", () => setPanel(false)],
          ] as [string, string, () => void][]).map(([icon, label, run], n) => {
            const p = spots[n] ?? { x: 0, y: 0 };
            return (
              <button key={n} className="orb glass" onClick={run} style={{ "--x": `${p.x}px`, "--y": `${p.y}px`, animationDelay: `${n * 45}ms` } as CSSProperties}>
                <span aria-hidden>{icon}</span>{label}
              </button>
            );
          })}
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
