export const STATUS_LABEL: Record<string, string> = {
  awaiting_payment: "Awaiting payment",
  pending_review: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

export const PAYMENT_LABEL: Record<string, string> = {
  qris: "QRIS",
  paypal: "PayPal",
  whatsapp: "Payment at WhatsApp",
  social: "Payment via social media",
};

// Wording for the buyer when choosing how to pay
export const PAYMENT_CHOICE_LABEL: Record<string, string> = {
  qris: "QRIS",
  paypal: "PayPal",
  whatsapp: "Pay via WhatsApp",
  social: "Pay via social media (DM)",
};

export type OrderItem = {
  product_id: string;
  name: string;
  price: number;
  quantity: number;
};
