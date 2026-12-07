"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Question, QuestionType } from "@/lib/forms/types";
import { site } from "@/lib/site";
import { saveQuestions } from "../actions";

const base = "rounded-card border border-line bg-surface px-3 py-2 text-sm";
const input = `w-full ${base}`;

const TYPE_LABEL: Record<QuestionType, string> = {
  short_text: "Short text",
  paragraph: "Paragraph",
  number: "Number",
  dropdown: "Dropdown",
  multiple_choice: "Multiple choice",
  checkboxes: "Checkboxes",
  product_picker: "Product menu",
};
const EXTRA_TYPES: QuestionType[] = [
  "short_text",
  "paragraph",
  "number",
  "dropdown",
  "multiple_choice",
  "checkboxes",
];
const isChoice = (t: QuestionType) => t === "dropdown" || t === "multiple_choice" || t === "checkboxes";
const newId = () => `q_${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;

export function QuestionEditor({
  formId,
  initial,
  pickupDays,
  slug,
}: {
  formId: string;
  initial: Question[];
  pickupDays: number[];
  slug: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [qs, setQs] = useState<Question[]>(initial);
  const [savedJson, setSavedJson] = useState(JSON.stringify(initial));
  const [addType, setAddType] = useState<QuestionType>("short_text");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const dirty = JSON.stringify(qs) !== savedJson;

  const patch = (i: number, p: Partial<Question>) =>
    setQs((l) => l.map((q, j) => (j === i ? { ...q, ...p } : q)));
  const move = (i: number, d: -1 | 1) =>
    setQs((l) => {
      const j = i + d;
      if (j < 0 || j >= l.length) return l;
      const n = [...l];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const duplicate = (i: number) =>
    setQs((l) => {
      const q = l[i];
      const copy: Question = {
        id: newId(),
        type: q.type,
        title: `${q.title} (copy)`,
        required: q.required,
        ...(q.help ? { help: q.help } : {}),
        ...(q.options ? { options: [...q.options] } : {}),
      };
      return [...l.slice(0, i + 1), copy, ...l.slice(i + 1)];
    });
  const remove = (i: number) => setQs((l) => l.filter((_, j) => j !== i));
  const add = () =>
    setQs((l) => [
      ...l,
      {
        id: newId(),
        type: addType,
        title: "New question",
        required: false,
        ...(isChoice(addType) ? { options: ["Option 1", "Option 2"] } : {}),
      },
    ]);

  const setOpt = (i: number, oi: number, v: string) =>
    setQs((l) =>
      l.map((q, j) => (j === i ? { ...q, options: (q.options ?? []).map((o, k) => (k === oi ? v : o)) } : q)),
    );
  const addOpt = (i: number) =>
    setQs((l) =>
      l.map((q, j) =>
        j === i ? { ...q, options: [...(q.options ?? []), `Option ${(q.options ?? []).length + 1}`] } : q,
      ),
    );
  const delOpt = (i: number, oi: number) =>
    setQs((l) => l.map((q, j) => (j === i ? { ...q, options: (q.options ?? []).filter((_, k) => k !== oi) } : q)));
  const upOpt = (i: number, oi: number) =>
    setQs((l) =>
      l.map((q, j) => {
        if (j !== i || oi === 0) return q;
        const o = [...(q.options ?? [])];
        [o[oi - 1], o[oi]] = [o[oi], o[oi - 1]];
        return { ...q, options: o };
      }),
    );

  function changeType(i: number, t: QuestionType) {
    const q = qs[i];
    patch(i, {
      type: t,
      ...(isChoice(t) && !(q.options && q.options.length) ? { options: ["Option 1", "Option 2"] } : {}),
    });
  }

  function save() {
    setMsg(null);
    start(async () => {
      const r = await saveQuestions(formId, qs);
      if (!r.ok) {
        setMsg({ ok: false, text: r.error });
        return;
      }
      setSavedJson(JSON.stringify(qs));
      setMsg({ ok: true, text: "Saved." });
      router.refresh();
    });
  }

  const dayText = pickupDays.map((d) => site.pickupDayLabels[d] ?? `Day ${d}`).join(", ");

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">
        Built-in questions can be renamed but not removed. Changing questions never changes orders that
        are already placed.
      </p>

      <ol className="space-y-3">
        {qs.map((q, i) => {
          const builtin = Boolean(q.field) || q.type === "product_picker";
          return (
            <li key={q.id} className="space-y-2 rounded-card border border-line bg-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted">
                  {builtin ? "Built-in · " : ""}
                  {TYPE_LABEL[q.type]}
                  {q.locked ? " · always on" : ""}
                </span>
                <div className="flex gap-1">
                  <button type="button" aria-label="Move up" disabled={i === 0}
                    className={`${base} px-2 py-1 disabled:opacity-40`} onClick={() => move(i, -1)}>
                    ↑
                  </button>
                  <button type="button" aria-label="Move down" disabled={i === qs.length - 1}
                    className={`${base} px-2 py-1 disabled:opacity-40`} onClick={() => move(i, 1)}>
                    ↓
                  </button>
                  {!builtin && (
                    <button type="button" className={`${base} px-2 py-1`} onClick={() => duplicate(i)}>
                      Duplicate
                    </button>
                  )}
                  {!q.locked && (
                    <button type="button" className={`${base} px-2 py-1 text-red-600`} onClick={() => remove(i)}>
                      Delete
                    </button>
                  )}
                </div>
              </div>

              <input aria-label="Question title" className={input} maxLength={200} value={q.title}
                onChange={(e) => patch(i, { title: e.target.value })} />
              <input aria-label="Help text" className={input} maxLength={300} placeholder="Help text (optional)"
                value={q.help ?? ""} onChange={(e) => patch(i, { help: e.target.value })} />

              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={q.locked ? true : q.required} disabled={q.locked}
                    onChange={(e) => patch(i, { required: e.target.checked })} />
                  Required
                </label>
                {!builtin && (
                  <select aria-label="Question type" className={`w-44 ${base}`} value={q.type}
                    onChange={(e) => changeType(i, e.target.value as QuestionType)}>
                    {EXTRA_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {TYPE_LABEL[t]}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {q.field === "pickup_day" && (
                <p className="text-xs text-muted">
                  Options come from the pickup days in Settings{dayText ? ` (now: ${dayText})` : ""}.
                </p>
              )}
              {q.type === "product_picker" && (
                <p className="text-xs text-muted">Products are managed on the Products page.</p>
              )}

              {isChoice(q.type) && !q.field && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Options</p>
                  {(q.options ?? []).map((o, oi) => (
                    <div key={oi} className="flex gap-2">
                      <input aria-label={`Option ${oi + 1}`} className={input} maxLength={100} value={o}
                        onChange={(e) => setOpt(i, oi, e.target.value)} />
                      <button type="button" aria-label="Move option up" disabled={oi === 0}
                        className={`${base} px-2 disabled:opacity-40`} onClick={() => upOpt(i, oi)}>
                        ↑
                      </button>
                      <button type="button" aria-label="Remove option" className={`${base} px-2`}
                        onClick={() => delOpt(i, oi)}>
                        ✕
                      </button>
                    </div>
                  ))}
                  <button type="button" className={base} onClick={() => addOpt(i)}>
                    Add option
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center gap-2 rounded-card border border-line bg-surface p-3">
        <select aria-label="New question type" className={`w-44 ${base}`} value={addType}
          onChange={(e) => setAddType(e.target.value as QuestionType)}>
          {EXTRA_TYPES.map((t) => (
            <option key={t} value={t}>
              {TYPE_LABEL[t]}
            </option>
          ))}
        </select>
        <button type="button" className={base} onClick={add} disabled={qs.length >= 40}>
          Add question
        </button>
      </div>

      <div className="sticky bottom-0 -mx-4 border-t border-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className={`min-w-0 text-sm ${msg && !msg.ok ? "text-red-600" : "text-muted"}`}>
            {msg?.text ?? (dirty ? "You have unsaved changes." : "")}
          </p>
          <div className="flex shrink-0 items-center gap-2">
            {slug && (
              <a href={`/form/${slug}?preview=1`} target="_blank" rel="noopener noreferrer"
                title={dirty ? "Save first to see your changes" : undefined} className={base}>
                Preview as buyer
              </a>
            )}
            <button type="button" disabled={pending || !dirty} onClick={save}
              className="rounded-card bg-primary px-4 py-2 text-sm font-medium text-primary-fg disabled:opacity-60">
              {pending ? "Saving…" : "Save questions"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
