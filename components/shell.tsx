"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cat } from "@/components/cat";
import { Activity, ArrowLeftRight, ChartNoAxesCombined, FileSpreadsheet, LayoutDashboard, Menu, Settings, ShieldCheck, Wallet, X } from "lucide-react";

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
  const links = items.map((x) => (
    <Link key={x.href} href={x.href} onClick={() => setOpen(false)} aria-current={path === x.href ? "page" : undefined} className={`navlink ${path === x.href ? "active" : ""}`}>
      <x.icon size={16} aria-hidden />
      {x.label}
    </Link>
  ));
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand"><Cat size={32} />sidequestoflife</div>
        <nav>{links}</nav>
      </aside>
      <div className="content">
        <div className="mobile-bar">
          <div className="brand"><Cat size={32} />sidequestoflife</div>
          <button className="btn secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={16} aria-hidden /> : <Menu size={16} aria-hidden />}
            {open ? "Tutup" : "Menu"}
          </button>
        </div>
        {open && <nav className="mobile-menu">{links}</nav>}
        <main className="main" key={path}>{children}</main>
      </div>
    </div>
  );
}
