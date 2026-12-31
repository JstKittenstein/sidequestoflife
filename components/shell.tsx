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

  const toggleTheme = () => {
    if (sky) return;
    const next = !dark;
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch {}
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return apply(next);
    setSky(next ? "night" : "day");
    setTimeout(() => apply(next), 1300);
    setTimeout(() => setSky(""), 2600);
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
          <nav>
            {items.map((x) => (
              <Link key={x.href} href={x.href} onClick={() => setOpen(false)} aria-current={path === x.href ? "page" : undefined}>
                <x.icon size={20} aria-hidden />
                {x.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      {open && <div className="island-scrim" onClick={() => setOpen(false)} />}
      <div className="content"><main className="main" key={path}>{children}</main></div>
      <Companion dark={dark} onTheme={toggleTheme} />
      {sky && <div className={`sky ${sky}`} aria-hidden><i /></div>}
    </div>
  );
}
