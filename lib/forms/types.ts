export type PaymentMode = "qris" | "paypal" | "whatsapp" | "social";

// Answers to these are saved into real order columns instead of the answers JSON.
export type BuiltinField =
  | "buyer_name"
  | "buyer_email"
  | "buyer_whatsapp"
  | "pickup_day";

export type QuestionType =
  | "short_text"
  | "paragraph"
  | "number"
  | "dropdown"
  | "multiple_choice"
  | "checkboxes"
  | "product_picker";

export type Question = {
  id: string;
  type: QuestionType;
  title: string;
  help?: string;
  required: boolean;
  options?: string[];
  field?: BuiltinField;
  locked?: boolean; // built-in, the builder will not let members remove it
};

export type AnswerValue = string | string[];
export type Answers = Record<string, AnswerValue>;

export type PublicForm = {
  id: string;
  member_id: string;
  title: string;
  description: string;
  is_open: boolean;
  deadline: string | null;
  questions: unknown;
  payment_modes: PaymentMode[];
  pickup_days: number[];
};

export type PublicProduct = {
  id: string;
  form_id: string;
  name: string;
  price: number;
  photo_path: string | null;
  category: string;
  sort: number;
  max_per_order: number | null;
  sold_out: boolean;
};

export type PublicMember = {
  id: string;
  booth_id: string;
  name: string;
  slug: string;
  bio: string;
  booth_number: string | null;
  hall: string | null;
};
