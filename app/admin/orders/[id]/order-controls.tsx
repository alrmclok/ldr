"use client";

import { useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import { ACTION_LABEL, NOTE_PRESETS, type StatusTarget } from "@/lib/admin/constants";
import { changeStatus, saveInternalNote, setPickedUp } from "./actions";

const inputCls =
  "w-full rounded-card border border-line bg-surface px-3 py-2 text-base outline-none focus:border-primary";

const TARGETS = Object.keys(ACTION_LABEL) as StatusTarget[];

export function StatusActions({ orderId, status }: { orderId: string; status: string }) {
  const [choice, setChoice] = useState<StatusTarget | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function confirm() {
    if (!choice) return;
    setError(null);
    startTransition(async () => {
      const res = await changeStatus(orderId, choice, note);
      if (!res.ok) return setError(res.error);
      setChoice(null);
      setNote("");
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        {TARGETS.map((t) => (
          <button
            key={t}
            type="button"
            disabled={status === t || pending}
            onClick={() => {
              setChoice(t);
              setNote("");
              setError(null);
            }}
            className={cn(
              "rounded-card border px-2 py-2.5 text-sm font-semibold disabled:opacity-40",
              choice === t ? "border-primary bg-primary text-primary-fg" : "border-line bg-surface",
            )}
          >
            {ACTION_LABEL[t]}
          </button>
        ))}
      </div>

      {choice && (
        <div className="flex flex-col gap-2 rounded-card bg-label/50 p-3">
          <p className="text-sm font-medium">{ACTION_LABEL[choice]}: note for the buyer (optional)</p>
          <div className="flex flex-wrap gap-1.5">
            {NOTE_PRESETS[choice].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setNote(p)}
                className="rounded-full border border-line bg-surface px-2.5 py-1 text-left text-xs"
              >
                {p}
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="The buyer sees this on their order page."
            className={inputCls}
          />
          {error && (
            <p role="alert" className="rounded-card bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={confirm}
              disabled={pending}
              className="flex-1 rounded-card bg-primary py-2.5 font-semibold text-primary-fg disabled:opacity-60"
            >
              {pending ? "Saving..." : `Confirm: ${ACTION_LABEL[choice]}`}
            </button>
            <button
              type="button"
              onClick={() => setChoice(null)}
              disabled={pending}
              className="rounded-card border border-line bg-surface px-4 py-2.5 text-sm"
            >
              Back
            </button>
          </div>
        </div>
      )}
      {!choice && error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

export function PickedUpToggle({ orderId, picked, status }: { orderId: string; picked: boolean; status: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const blocked = !picked && status !== "approved";

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={pending || blocked}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const res = await setPickedUp(orderId, !picked);
            if (!res.ok) setError(res.error);
          });
        }}
        className={cn(
          "rounded-card border px-3 py-2.5 text-sm font-semibold disabled:opacity-50",
          picked ? "border-line bg-surface" : "border-primary bg-primary text-primary-fg",
        )}
      >
        {picked ? "Picked up. Tap to undo" : "Mark as picked up"}
      </button>
      {blocked && <p className="text-xs text-muted">Only approved orders can be picked up.</p>}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

export function InternalNoteForm({ orderId, initial }: { orderId: string; initial: string }) {
  const [note, setNote] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2">
      <textarea
        rows={3}
        maxLength={1000}
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
          setSaved(false);
        }}
        placeholder="For example: paid via WA, checked on 3 May"
        className={inputCls}
      />
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={pending || note === initial}
          onClick={() => {
            setError(null);
            startTransition(async () => {
              const res = await saveInternalNote(orderId, note);
              if (res.ok) setSaved(true);
              else setError(res.error);
            });
          }}
          className="rounded-card border border-line bg-surface px-4 py-2 text-sm font-medium disabled:opacity-50"
        >
          {pending ? "Saving..." : "Save note"}
        </button>
        {saved && <span className="text-sm text-muted">Saved</span>}
        {error && <span className="text-sm text-red-700">{error}</span>}
      </div>
    </div>
  );
}
