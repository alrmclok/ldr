"use client";

import { useActionState } from "react";
import { login } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);

  return (
    <form action={action} className="flex w-full flex-col gap-3">
      <input
        name="email"
        type="email"
        autoComplete="email"
        placeholder="Email"
        required
        className="rounded-card border border-line bg-surface px-3 py-2"
      />
      <input
        name="password"
        type="password"
        autoComplete="current-password"
        placeholder="Password"
        required
        className="rounded-card border border-line bg-surface px-3 py-2"
      />
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button
        disabled={pending}
        className="rounded-card bg-primary px-3 py-2 font-medium text-primary-fg disabled:opacity-60"
      >
        {pending ? "Logging in..." : "Log in"}
      </button>
    </form>
  );
}
