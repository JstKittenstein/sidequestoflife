import type { Leg, Slip } from "@/lib/types";

/** "Arsenal vs Fulham" -> ["Arsenal", "Fulham"], or null if the format is wrong. */
export function parseMatch(match: string): [string, string] | null {
  const parts = match.trim().split(/\s+(?:vs\.?|v)\s+/i);
  return parts.length === 2 && parts[0] && parts[1] ? [parts[0].trim(), parts[1].trim()] : null;
}

export type Tally = { total: number; won: number; lost: number; void: number; pending: number };

export function tally(statuses: string[]): Tally {
  const t: Tally = { total: statuses.length, won: 0, lost: 0, void: 0, pending: 0 };
  for (const s of statuses) {
    if (s === "won") t.won++;
    else if (s === "lost") t.lost++;
    else if (s === "pending") t.pending++;
    else t.void++; // void and push
  }
  return t;
}

/** Won / (won + lost). Void and pending are not results. */
export function legWinRate(t: Tally): number | null {
  return t.won + t.lost ? (t.won / (t.won + t.lost)) * 100 : null;
}

/** Won slips / settled slips, excluding void ones. Cashouts count as not won. */
export function slipWinRate(slips: Slip[]): number | null {
  const counted = slips.filter((s) => s.status !== "pending" && s.status !== "void");
  return counted.length ? (counted.filter((s) => s.status === "won").length / counted.length) * 100 : null;
}

export const percent = (n: number | null) => (n === null ? "—" : `${n.toFixed(1)}%`);

export function groupLegs(legs: Leg[], keys: (leg: Leg) => string[]) {
  const groups = new Map<string, { name: string; statuses: string[] }>();
  for (const leg of legs) {
    for (const name of keys(leg)) {
      const id = name.trim().toLowerCase();
      const group = groups.get(id) ?? { name: name.trim(), statuses: [] };
      group.statuses.push(leg.status);
      groups.set(id, group);
    }
  }
  return [...groups.values()]
    .map((g) => ({ name: g.name, ...tally(g.statuses) }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

const monthKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit" }).format(new Date(iso)).slice(0, 7);

/** Win rates grouped by the month the slip was created (Jakarta time). */
export function monthly(slips: Slip[], legs: Leg[]) {
  const months = [...new Set(slips.map((s) => monthKey(s.created_at)))].sort();
  return months.map((month) => {
    const own = slips.filter((s) => monthKey(s.created_at) === month);
    const ids = new Set(own.map((s) => s.id));
    return { month, leg: legWinRate(tally(legs.filter((l) => ids.has(l.slip_id)).map((l) => l.status))), slip: slipWinRate(own) };
  });
}
