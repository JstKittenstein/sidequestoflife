import type { LegStatus, SlipStatus } from "@/lib/types";

export const statusLabel: Record<SlipStatus | LegStatus, string> = {
  pending: "Menunggu",
  won: "Menang",
  lost: "Kalah",
  void: "Void",
  cashout: "Cashout",
  partial_cashout: "Cashout sebagian",
  push: "Push",
};

// Menang setengah disimpan sebagai "won" dengan payout di tengah antara stake dan payout penuh.
export const halfPayout = (s: { stake: number; potential_payout: number }) => Math.round(((Number(s.stake) + Number(s.potential_payout)) / 2) * 100) / 100;
export const isHalf = (s: { status: string; stake: number; potential_payout: number; actual_payout: number | null }) =>
  s.status === "won" && Math.abs(Number(s.actual_payout) - halfPayout(s)) < 1;

// Kalah setengah disimpan sebagai "cashout" sebesar setengah stake (status "lost" di database wajib payout 0).
export const isHalfLoss = (s: { status: string; stake: number; actual_payout: number | null }) =>
  s.status === "cashout" && Math.abs(Number(s.actual_payout) - Number(s.stake) / 2) < 0.01;

export function Status({ value, half, halfLoss }: { value: SlipStatus; half?: boolean; halfLoss?: boolean }) {
  return <span className={`status ${value}`}>{half ? "Menang ½" : halfLoss ? "Kalah ½" : statusLabel[value]}</span>;
}
