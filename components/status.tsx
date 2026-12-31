import type { SlipStatus } from "@/lib/types";

export const statusLabel: Record<SlipStatus, string> = {
  pending: "Menunggu",
  won: "Menang",
  lost: "Kalah",
  void: "Void",
  cashout: "Cashout",
  partial_cashout: "Cashout sebagian",
};

export function Status({ value }: { value: SlipStatus }) {
  return <span className={`status ${value}`}>{statusLabel[value]}</span>;
}
