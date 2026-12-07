import { z } from "zod";
import { DEFAULT_QUESTIONS, resolveQuestions } from "@/lib/forms/defaults";
import type { Question } from "@/lib/forms/types";

export const MAX_QUESTIONS = 40;

const TYPES = [
  "short_text",
  "paragraph",
  "number",
  "dropdown",
  "multiple_choice",
  "checkboxes",
  "product_picker",
] as const;
const FIELDS = ["buyer_name", "buyer_email", "buyer_whatsapp", "pickup_day"] as const;
const text = (max: number) => z.string().trim().max(max);

const questionSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]{1,40}$/, "A question has a bad id. Please reload the page."),
  type: z.enum(TYPES),
  title: text(200).min(1, "Every question needs a title."),
  help: text(300).optional(),
  required: z.boolean(),
  options: z.array(text(100)).max(30).optional(),
  field: z.enum(FIELDS).optional(),
  locked: z.boolean().optional(),
});

type Out = { ok: true; questions: Question[] } | { ok: false; error: string };
const bad = (error: string): Out => ({ ok: false, error });

// Members may only change titles, help text, required and the extra questions.
// Built-in questions keep their type, field and locked flag from the defaults,
// so checkout can never lose the buyer name, email, pickup day or product menu.
export function normalizeQuestions(raw: unknown): Out {
  const parsed = z
    .array(questionSchema)
    .min(1, "The form needs at least one question.")
    .max(MAX_QUESTIONS, `A form can have at most ${MAX_QUESTIONS} questions.`)
    .safeParse(raw);
  if (!parsed.success) return bad(parsed.error.issues[0]?.message ?? "Please check the questions.");

  const seen = new Set<string>();
  const out: Question[] = [];
  let pickers = 0;

  for (const q of parsed.data) {
    if (seen.has(q.id)) return bad("Two questions share the same id. Please reload the page.");
    seen.add(q.id);
    const help = q.help ? { help: q.help } : {};

    const builtin = q.field
      ? DEFAULT_QUESTIONS.find((d) => d.field === q.field)
      : q.type === "product_picker"
        ? DEFAULT_QUESTIONS.find((d) => d.type === "product_picker")
        : undefined;

    if (builtin) {
      if (builtin.type === "product_picker") pickers++;
      out.push({
        id: builtin.id,
        type: builtin.type,
        title: q.title,
        required: builtin.locked ? true : q.required,
        ...(builtin.field ? { field: builtin.field } : {}),
        ...(builtin.locked ? { locked: true } : {}),
        ...help,
      });
      continue;
    }

    if (!/^q_[a-z0-9]{6,12}$/.test(q.id)) return bad("A question has a bad id. Please reload the page.");
    const choice = q.type === "dropdown" || q.type === "multiple_choice" || q.type === "checkboxes";
    let options: string[] | undefined;
    if (choice) {
      options = (q.options ?? []).filter(Boolean);
      if (options.length < 2) return bad(`Add at least two options to “${q.title}”.`);
      if (new Set(options).size !== options.length) return bad(`“${q.title}” has the same option twice.`);
    }
    out.push({
      id: q.id,
      type: q.type,
      title: q.title,
      required: q.required,
      ...(options ? { options } : {}),
      ...help,
    });
  }

  if (pickers > 1) return bad("The form can only have one product menu.");
  return { ok: true, questions: resolveQuestions(out) };
}
