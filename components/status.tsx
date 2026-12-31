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

export function Status({ value }: { value: SlipStatus }) {
  return <span className={`status ${value}`}>{statusLabel[value]}</span>;
}
