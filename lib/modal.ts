import { createClient } from "@/lib/supabase";

// Aturan: penarikan dianggap mengembalikan modal dulu, sisanya baru keuntungan.
export async function fetchModal(user: string) {
  const sb = createClient();
  const acc = await sb.from("accounts").select("id,balance").eq("user_id", user).eq("account_type", "betting").single();
  if (acc.error) throw acc.error;
  let deposit = 0, withdrawn = 0;
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from("transactions").select("type,amount").eq("user_id", user).in("type", ["deposit", "withdrawal"]).order("id").range(from, from + 999);
    if (error) throw error;
    for (const t of data) if (t.type === "deposit") deposit += Number(t.amount); else withdrawn += Number(t.amount);
    if (data.length < 1000) break;
  }
  const open = await sb.from("bet_slips").select("stake").eq("user_id", user).eq("status", "pending");
  if (open.error) throw open.error;
  const pending = open.data.reduce((n, s) => n + Number(s.stake), 0);
  const balance = Number(acc.data.balance);
  const unreturned = Math.max(0, deposit - withdrawn); // modal yang belum balik
  return {
    deposit, withdrawn, balance, pending,
    netProfit: balance + pending + withdrawn - deposit,
    capitalLeft: Math.min(balance, unreturned),
    profitLeft: Math.max(0, balance - unreturned),
    profitTaken: Math.max(0, withdrawn - deposit),
    shortfall: Math.max(0, unreturned - balance),
  };
}
