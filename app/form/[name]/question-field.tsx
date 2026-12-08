"use client";

import { pickupLabel, EITHER_DAY } from "@/lib/pickup";
import type { AnswerValue, Question } from "@/lib/forms/types";

const inputCls =
  "w-full rounded-card border border-line bg-surface px-3 py-2.5 text-base outline-none focus:border-primary";

type Props = {
  q: Question;
  value: AnswerValue | undefined;
  onChange: (v: AnswerValue) => void;
  error?: string;
  pickupDays: number[];
};

export function QuestionField({ q, value, onChange, error, pickupDays }: Props) {
  const id = `f-${q.id}`;
  const str = typeof value === "string" ? value : "";
  const arr = Array.isArray(value) ? value : [];

  const options =
    q.field === "pickup_day"
      ? [
          ...pickupDays.map((d) => ({ value: String(d), label: pickupLabel(d) })),
          // not sure yet? only makes sense when there is more than one day to choose from
          ...(pickupDays.length > 1 ? [{ value: String(EITHER_DAY), label: pickupLabel(EITHER_DAY) }] : []),
        ]
      : (q.options ?? []).map((o) => ({ value: o, label: o }));

  const title = (
    <>
      {q.title}
      {q.required && (
        <span aria-hidden className="ml-0.5 text-primary">
          *
        </span>
      )}
    </>
  );

  let control: React.ReactNode;
  let labelled: React.ReactNode;

  switch (q.type) {
    case "paragraph":
      labelled = (
        <label htmlFor={id} className="font-medium">
          {title}
        </label>
      );
      control = (
        <textarea
          id={id}
          rows={3}
          value={str}
          onChange={(e) => onChange(e.target.value)}
          className={inputCls}
        />
      );
      break;

    case "number":
      labelled = (
        <label htmlFor={id} className="font-medium">
          {title}
        </label>
      );
      control = (
        <input
          id={id}
          type="number"
          inputMode="numeric"
          value={str}
          onChange={(e) => onChange(e.target.value)}
          className={inputCls}
        />
      );
      break;

    case "dropdown":
      labelled = (
        <label htmlFor={id} className="font-medium">
          {title}
        </label>
      );
      control = (
        <select id={id} value={str} onChange={(e) => onChange(e.target.value)} className={inputCls}>
          <option value="">Choose...</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
      break;

    case "multiple_choice":
      labelled = <legend className="font-medium">{title}</legend>;
      control = (
        <div className="mt-2 flex flex-col gap-2">
          {options.map((o) => (
            <label key={o.value} className="flex items-center gap-2">
              <input
                type="radio"
                name={id}
                checked={str === o.value}
                onChange={() => onChange(o.value)}
                className="size-4 accent-[var(--primary)]"
              />
              {o.label}
            </label>
          ))}
        </div>
      );
      break;

    case "checkboxes":
      labelled = <legend className="font-medium">{title}</legend>;
      control = (
        <div className="mt-2 flex flex-col gap-2">
          {options.map((o) => (
            <label key={o.value} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={arr.includes(o.value)}
                onChange={(e) =>
                  onChange(e.target.checked ? [...arr, o.value] : arr.filter((v) => v !== o.value))
                }
                className="size-4 accent-[var(--primary)]"
              />
              {o.label}
            </label>
          ))}
        </div>
      );
      break;

    default: {
      // short_text
      const type = q.field === "buyer_email" ? "email" : q.field === "buyer_whatsapp" ? "tel" : "text";
      const autoComplete =
        q.field === "buyer_email" ? "email" : q.field === "buyer_name" ? "name" : q.field === "buyer_whatsapp" ? "tel" : "off";
      labelled = (
        <label htmlFor={id} className="font-medium">
          {title}
        </label>
      );
      control = (
        <input
          id={id}
          type={type}
          autoComplete={autoComplete}
          value={str}
          onChange={(e) => onChange(e.target.value)}
          className={inputCls}
        />
      );
    }
  }

  const grouped = q.type === "multiple_choice" || q.type === "checkboxes";
  const body = (
    <>
      {labelled}
      {q.help && <p className="mb-2 text-sm text-muted">{q.help}</p>}
      {control}
      {error && (
        <p role="alert" className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      )}
    </>
  );

  return (
    <div
      id={`q-${q.id}`}
      className="scroll-mt-4 rounded-card border border-line bg-surface p-4"
    >
      {grouped ? <fieldset>{body}</fieldset> : <div className="flex flex-col gap-1">{body}</div>}
    </div>
  );
}
