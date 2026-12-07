"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

type Props = {
  text?: string;           // what to copy
  useCurrentUrl?: boolean; // copy this page's link instead
  label?: string;
  className?: string;
};

export function CopyButton({ text, useCurrentUrl, label = "Copy", className }: Props) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(useCurrentUrl ? window.location.href : (text ?? ""));
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2000);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={cn("rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-medium", className)}
    >
      {state === "copied" ? "Copied!" : state === "failed" ? "Could not copy" : label}
    </button>
  );
}
