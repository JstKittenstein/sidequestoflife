"use client";
import { useEffect, useState } from "react";

export function Tampilan() {
  const [skin, setSkin] = useState("cute");
  useEffect(() => setSkin(document.documentElement.dataset.skin ?? "cute"), []);
  const pick = (v: string) => {
    setSkin(v); document.documentElement.dataset.skin = v;
    try { localStorage.setItem("skin", v); } catch {}
  };
  return (
    <section className="panel">
      <h2>Tema</h2>
      <div className="period">
        {[["cute", "🎀 Cute"], ["lofi", "🎧 Lofi Pixel"]].map(([v, l]) => (
          <button key={v} className={`btn ${skin === v ? "" : "secondary"}`} aria-pressed={skin === v} onClick={() => pick(v)}>{l}</button>
        ))}
      </div>
    </section>
  );
}
