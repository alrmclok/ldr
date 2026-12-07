import type { Metadata } from "next";
import { site } from "@/lib/site";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">{site.shortName} admin</h1>
      <LoginForm />
    </main>
  );
}
