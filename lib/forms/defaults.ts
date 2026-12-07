import type { Question } from "./types";

export const DEFAULT_QUESTIONS: Question[] = [
  { id: "buyer_name", type: "short_text", title: "Your name", required: true, field: "buyer_name", locked: true },
  {
    id: "buyer_email",
    type: "short_text",
    title: "Email",
    help: "Your invoice and order updates are sent here.",
    required: true,
    field: "buyer_email",
    locked: true,
  },
  {
    id: "buyer_whatsapp",
    type: "short_text",
    title: "WhatsApp number (optional)",
    required: false,
    field: "buyer_whatsapp",
  },
  { id: "pickup_day", type: "multiple_choice", title: "Pickup day", required: true, field: "pickup_day", locked: true },
  { id: "products", type: "product_picker", title: "Choose your merch", required: true, locked: true },
];

// Uses the form's saved list, and makes sure the built-in fields always exist
// (an empty or damaged list never breaks checkout).
export function resolveQuestions(raw: unknown): Question[] {
  const saved = Array.isArray(raw) ? (raw as Question[]) : [];
  if (saved.length === 0) return DEFAULT_QUESTIONS;

  const has = (d: Question) =>
    saved.some((q) => (d.field ? q.field === d.field : q.type === d.type));
  const missing = DEFAULT_QUESTIONS.filter((d) => d.locked && !has(d));
  const top = missing.filter((d) => d.field === "buyer_name" || d.field === "buyer_email");
  const bottom = missing.filter((d) => !top.includes(d));
  return [...top, ...saved, ...bottom];
}
