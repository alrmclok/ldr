"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createForm } from "./forms/actions";

export function CreateFormButton({ memberId }: { memberId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setErr(null);
          start(async () => {
            const r = await createForm(memberId);
            if (!r.ok) {
              setErr(r.error);
              return;
            }
            router.refresh();
          });
        }}
        className="rounded-card bg-primary px-4 py-2 text-sm font-medium text-primary-fg disabled:opacity-60"
      >
        {pending ? "Creating…" : "Create the form"}
      </button>
      {err && <p className="text-sm text-red-600">{err}</p>}
    </div>
  );
}
