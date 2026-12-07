// Shared by admin pages and client components. No secrets here.
export const STATUS_ORDER = [
  "awaiting_payment",
  "pending_review",
  "approved",
  "rejected",
  "cancelled",
] as const;

export const STATUS_BADGE: Record<string, string> = {
  awaiting_payment: "bg-amber-100 text-amber-900",
  pending_review: "bg-blue-100 text-blue-900",
  approved: "bg-green-100 text-green-900",
  rejected: "bg-red-100 text-red-900",
  cancelled: "bg-neutral-200 text-neutral-800",
};

// "Pending for a while": still not approved/rejected/cancelled after this many hours.
export const STALE_HOURS = 24;

export type StatusTarget = "approved" | "rejected" | "cancelled";

export const ACTION_LABEL: Record<StatusTarget, string> = {
  approved: "Approve",
  rejected: "Reject",
  cancelled: "Cancel (refund)",
};

// Quick notes the buyer sees on their order page. Members can edit them before sending.
export const NOTE_PRESETS: Record<StatusTarget, string[]> = {
  approved: ["Payment received, thank you! See you at the booth.", "Approved. Please show your order code at pickup."],
  rejected: [
    "We could not find your payment. Please contact us.",
    "The amount sent does not match the total.",
    "The proof image is unclear. Please contact us.",
  ],
  cancelled: [
    "Cancelled as you asked. Your refund is on its way.",
    "Sorry, this item ran out. Your refund is on its way.",
  ],
};
