export type Account = { id: string; name: string; account_type: "personal" | "betting"; balance: number };
export type Transaction = { id: string; type: string; amount: number; description: string | null; created_at: string; account_id: string };
export type SlipStatus = "pending" | "won" | "lost" | "void" | "cashout" | "partial_cashout";
export type Slip = { id: string; reference: string; platform: string; stake: number; total_odds: number; potential_payout: number; actual_payout: number | null; net_result: number | null; status: SlipStatus; created_at: string; notes: string | null };
export type LegStatus = "pending" | "won" | "lost" | "void" | "push";
export type Leg = { id: string; slip_id: string; home_team: string; away_team: string; market: string | null; selection: string | null; odds: number | null; status: LegStatus; position: number };
