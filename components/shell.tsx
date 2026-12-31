"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cat } from "@/components/cat";
import { Companion } from "@/components/companion";
import { Activity, ArrowLeftRight, ChartNoAxesCombined, FileSpreadsheet, LayoutDashboard, Settings, ShieldCheck, Wallet } from "lucide-react";

const items = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/finance", label: "Finance", icon: Wallet },
  { href: "/betting", label: "Betting", icon: Activity },
  { href: "/transactions", label: "Transaksi", icon: ArrowLeftRight },
  { href: "/analytics", label: "Analytics", icon: ChartNoAxesCombined },
  { href: "/risk", label: "Batas risiko", icon: ShieldCheck },
  { href: "/imports", label: "Import", icon: FileSpreadsheet },
  { href: "/settings", label: "Pengaturan", icon: Settings },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [sky, setSky] = useState<"" | "night" | "day">("");
  const [dark, setDark] = useState(false);
  const here = items.find((x) => x.href === path) ?? items[0];

  const apply = (v: boolean) => { setDark(v); document.documentElement.dataset.theme = v ? "dark" : "light"; };
  useEffect(() => { try { apply(localStorage.getItem("theme") === "dark"); } catch {} }, []);
  useEffect(() => setOpen(false), [path]);

  const [lofi, setLofi] = useState(false);
  useEffect(() => { try { const v = localStorage.getItem("skin") === "lofi"; setLofi(v); document.documentElement.dataset.skin = v ? "lofi" : "cute"; } catch {} }, []);
  const toggleSkin = () => {
    const v = !lofi; setLofi(v); document.documentElement.dataset.skin = v ? "lofi" : "cute";
    try { localStorage.setItem("skin", v ? "lofi" : "cute"); } catch {}
  };

  const toggleTheme = () => {
    if (sky) return;
    const next = !dark;
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch {}
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return apply(next);
    setSky(next ? "night" : "day");
    setTimeout(() => apply(next), 1700);
    setTimeout(() => setSky(""), 3400);
  };

  return (
    <div className="shell">
      <header className={`island glass ${open ? "open" : ""}`} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
        <button className="island-pill" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Cat size={28} />
          <b>{here.label}</b>
          <here.icon size={16} aria-hidden />
        </button>
        <div className="island-body" inert={!open}>
          <div className="island-inner">
          <nav>
            {items.map((x) => (
              <Link key={x.href} href={x.href} onClick={() => setOpen(false)} aria-current={path === x.href ? "page" : undefined}>
                <x.icon size={20} aria-hidden />
                {x.label}
              </Link>
            ))}
          </nav>
          <button className="skin-toggle" onClick={toggleSkin}>{lofi ? "🎀 Tema cute" : "🎧 Tema lofi"}</button>
          </div>
        </div>
      </header>
      {open && <div className="island-scrim" onClick={() => setOpen(false)} />}
      <div className="content"><main className="main" key={path}>{children}</main></div>
      <Companion dark={dark} onTheme={toggleTheme} lofi={lofi} onSkin={toggleSkin} />
      {sky && <svg className={`sky ${sky}`} viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <rect className="sky-bg" x="0" y="0" width="1200" height="800" />
        <circle className="sun" cx="600" cy="230" r="46" fill="#ffd45c" />
        <g className="moon"><circle cx="600" cy="230" r="38" fill="#eef0ff" /><circle cx="586" cy="220" r="8" fill="#cdd1ee" /><circle cx="612" cy="244" r="5" fill="#cdd1ee" /></g>
        <path d="M0 610V500L180 390l130 90 170-180 120 210 120-210 170 180 130-90 180 110v110z" fill="#4b4a78" />
        <path d="M444 338l36-38 22 39-22-9zM698 339l22-39 36 38-36-8z" fill="#f4f2ff" />
        <path d="M0 610v-60q200-60 380 20t220 30q60 10 220-30t380 40z" fill="#2c3157" />
        <rect y="605" width="1200" height="195" fill="#355b85" />
        <path className="glint" d="M560 630h80M575 660h50M550 695h100M582 730h36" stroke="#ffe9b0" strokeWidth="6" strokeLinecap="round" />
      </svg>}
    </div>
  );
}
