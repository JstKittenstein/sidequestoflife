import { createClient } from "@/lib/supabase";

type Tx = { type: string; amount: number; reference_id: string | null; account_id: string };

async function all<T>(table: "transactions" | "bet_slips", columns: string, user: string): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await createClient().from(table).select(columns).eq("user_id", user).order("created_at").order("id").range(from, from + 999);
    if (error) throw error;
    rows.push(...(data as T[]));
    if (data.length < 1000) return rows;
  }
}

// Modal real time: stake ambil dari modal dulu. Menang/void/cashout balikin porsi modalnya, kalah hangus.
export async function fetchModal(user: string) {
  const [acc, txs, slips] = await Promise.all([
    createClient().from("accounts").select("id,balance").eq("user_id", user).eq("account_type", "betting").single(),
    all<Tx>("transactions", "type,amount,reference_id,account_id", user),
    all<{ id: string; stake: number; status: string; actual_payout: number | null }>("bet_slips", "id,stake,status,actual_payout", user),
  ]);
  if (acc.error) throw acc.error;
  const byId = new Map(slips.map((s) => [s.id, s]));
  const held = new Map<string, number>(); // porsi modal yang lagi dipasang per slip
  let capital = 0, deposit = 0, withdrawn = 0;
  for (const t of txs) {
    const amount = Number(t.amount), id = t.reference_id ?? "";
    // "income" ke betting wallet = modal yang dicatat lewat menu Pemasukan lama.
    if (t.type === "deposit" || (t.type === "income" && t.account_id === acc.data.id)) { deposit += amount; capital += amount; }
    else if (t.type === "internal_transfer") capital += amount; // keuntungan dipindah ke modal
    else if (t.type === "withdrawal") { withdrawn += amount; capital = Math.max(0, capital - amount); }
    else if (t.type === "stake") { const part = Math.min(capital, amount); capital -= part; held.set(id, part); }
    else if (t.type === "payout" || t.type === "cashout") {
      capital += Math.min(Number(byId.get(id)?.actual_payout ?? 0), held.get(id) ?? 0);
      held.delete(id);
    }
  }
  const balance = Number(acc.data.balance);
  const pending = slips.filter((s) => s.status === "pending").reduce((n, s) => n + Number(s.stake), 0);
  const capitalLeft = Math.min(capital, balance);
  return {
    deposit, pending, capitalLeft,
    profitLeft: Math.max(0, balance - capitalLeft),
    netProfit: balance + pending + withdrawn - deposit,
  };
}
