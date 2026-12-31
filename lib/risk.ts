export type Pct = { target: number; loss: number; stake: number };
export type Limits = { daily_loss_limit?: number | null; weekly_loss_limit?: number | null; monthly_loss_limit?: number | null; maximum_stake?: number | null; maximum_pending_exposure?: number | null };
export type Row = { stake: number; status: string; net_result: number | null; settled_at: string | null };

export const defaults: Pct = { target: 10, loss: 10, stake: 5 };
export function loadPct(): Pct {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem("harian") ?? "{}") }; } catch { return defaults; }
}
export const day = (d: string | Date) => new Date(d).toLocaleDateString("sv-SE"); // YYYY-MM-DD waktu lokal
const num = (v: number | null | undefined) => (v == null ? null : Number(v));

export function hitung(rows: Row[], wallet: number, limits: Limits, pct: Pct, modal: number, now = new Date()) {
  const todayKey = day(now);
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const weekKey = day(monday), monthKey = todayKey.slice(0, 8) + "01";

  const perDay = new Map<string, number>();
  for (const r of rows) if (r.settled_at) perDay.set(day(r.settled_at), (perDay.get(day(r.settled_at)) ?? 0) + Number(r.net_result ?? 0));
  const since = (key: string) => [...perDay].filter(([d]) => d >= key).reduce((n, [, v]) => n + v, 0);

  const today = perDay.get(todayKey) ?? 0;
  const pending = rows.filter((r) => r.status === "pending").reduce((n, r) => n + Number(r.stake), 0);
  const equity = wallet + pending;
  const capital = Math.min(modal, equity), profit = equity - capital;
  const base = Math.max(0, Math.min(modal, equity - today)); // modal di awal hari (perkiraan)
  const target = (base * pct.target) / 100;

  const daily = num(limits.daily_loss_limit);
  const periods = [
    { label: "harian", limit: daily ?? (base * pct.loss) / 100, net: today, fixed: daily != null },
    { label: "mingguan", limit: num(limits.weekly_loss_limit), net: since(weekKey), fixed: true },
    { label: "bulanan", limit: num(limits.monthly_loss_limit), net: since(monthKey), fixed: true },
  ].flatMap((p) => (p.limit == null ? [] : [{ ...p, limit: p.limit, used: Math.max(0, -p.net), room: Math.max(0, p.limit + p.net - pending) }]));

  const hit = periods.find((p) => (p.used > 0 && p.used >= p.limit) || (p.fixed && p.limit === 0));
  const room = Math.min(...periods.map((p) => p.room));
  const fixedStake = num(limits.maximum_stake), maxPending = num(limits.maximum_pending_exposure);
  const maxStake = Math.max(0, Math.floor(Math.min(
    (base * pct.stake) / 100,
    fixedStake ?? Infinity,
    maxPending == null ? Infinity : maxPending - pending,
    room,
    wallet,
  )));

  const status = hit ? `🛑 Batas rugi ${hit.label} kena. Stop dulu.`
    : today >= target && target > 0 ? "🎉 Target tercapai. Amanin, stop dulu."
    : maxStake <= 0 ? (pending > 0 ? "⏳ Ruang habis. Tunggu slip pending selesai." : "Belum ada ruang untuk slip baru.")
    : "Masih dalam batas. Nggak ada target juga nggak apa-apa.";

  return { capital, profit, perDay, today, pending, target, periods, maxStake, maxPending, status };
}
