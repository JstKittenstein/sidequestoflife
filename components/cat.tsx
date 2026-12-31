"use client";
import { PixelCat } from "@/components/pixel";
import { useEffect, useRef, useState } from "react";

/** Original cat mascot: eyes follow the pointer, petting it makes it purr. */
export function Cat({ size = 120, interactive = false }: { size?: number; interactive?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [pets, setPets] = useState(0);
  const [happy, setHappy] = useState(false);

  useEffect(() => {
    if (!interactive || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = (e: PointerEvent) => {
      const box = ref.current?.getBoundingClientRect();
      if (!box) return;
      const dx = e.clientX - (box.left + box.width / 2);
      const dy = e.clientY - (box.top + box.height / 2);
      const d = Math.hypot(dx, dy) || 1;
      setLook({ x: (dx / d) * 3, y: (dy / d) * 3 });
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, [interactive]);

  useEffect(() => {
    if (!pets) return;
    setHappy(true);
    const t = setTimeout(() => setHappy(false), 1400);
    return () => clearTimeout(t);
  }, [pets]);

  const art = (<>
    <svg ref={ref} width={size} height={size} viewBox="0 0 120 120" aria-hidden className="cat">
      <path className="cat-tail" d="M88 100c22 2 26-20 14-30" fill="none" stroke="#f2a65a" strokeWidth="10" strokeLinecap="round" />
      <ellipse cx="60" cy="96" rx="32" ry="20" fill="#f7b76f" />
      <path d="M26 46 24 12l26 18M94 46l2-34-26 18" fill="#f7b76f" stroke="#f7b76f" strokeWidth="6" strokeLinejoin="round" />
      <path d="M31 30 30 20l9 7M89 30l1-10-9 7" fill="#ffc9d2" />
      <ellipse cx="60" cy="56" rx="40" ry="34" fill="#f7b76f" />
      <path d="M52 24v10M60 22v13M68 24v10" stroke="#e08f45" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="60" cy="68" rx="20" ry="14" fill="#fff4e6" />
      {happy ? (
        <path d="M38 55q6-8 12 0M70 55q6-8 12 0" fill="none" stroke="#4a3340" strokeWidth="3.5" strokeLinecap="round" />
      ) : (
        <g className="cat-eyes" fill="#4a3340">
          <circle cx={44 + look.x} cy={54 + look.y} r="5" />
          <circle cx={76 + look.x} cy={54 + look.y} r="5" />
        </g>
      )}
      <path d="M56 63h8l-4 5z" fill="#ef7f95" />
      <path d="M60 68q-2 7-9 4M60 68q2 7 9 4" fill="none" stroke="#4a3340" strokeWidth="2" strokeLinecap="round" />
      <path d="M32 66 14 63M32 72l-17 4M88 66l18-3M88 72l17 4" stroke="#a9744f" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="33" cy="66" r="5" fill="#ffc9d2" opacity=".8" />
      <circle cx="87" cy="66" r="5" fill="#ffc9d2" opacity=".8" />
    </svg><PixelCat size={size} /></>
  );

  if (!interactive) return art;
  return (
    <button type="button" className="cat-button" onClick={() => setPets((n) => n + 1)} aria-label="Elus kucing">
      {happy && <span key={pets} className="purr" role="status">prrr ♥</span>}
      {art}
    </button>
  );
}
