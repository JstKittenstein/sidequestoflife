import { createClient } from "@/lib/supabase";
import type { Leg, Slip } from "@/lib/types";

const PAGE = 1000; // Supabase returns at most 1000 rows per request

async function all<T>(table: "bet_slips" | "bet_legs", user: string): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await createClient().from(table).select("*").eq("user_id", user).order("created_at", { ascending: false }).order("id").range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) return rows;
  }
}

export async function fetchSlipsAndLegs(user: string) {
  const [slips, legs] = await Promise.all([all<Slip>("bet_slips", user), all<Leg>("bet_legs", user)]);
  legs.sort((a, b) => a.position - b.position);
  return { slips, legs };
}
