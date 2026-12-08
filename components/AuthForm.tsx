"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Mode = "login" | "signup";

const TEXT = {
  login: { title: "Log in", intro: "Welcome back. Enter your account details.", button: "Log in",
    switchText: "No account yet?", switchLink: "Create one", switchHref: "/signup" },
  signup: { title: "Create your account", intro: "Use at least 8 characters for your password.", button: "Create account",
    switchText: "Already have an account?", switchLink: "Log in", switchHref: "/login" },
};

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const t = TEXT[mode];

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
    });
    setBusy(false);
    if (res.ok) {
      router.replace("/dashboard");
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Something went wrong. Try again.");
    }
  }

  return (
    <form onSubmit={onSubmit}
      className="flex w-full max-w-sm flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-10 shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-2xl font-bold tracking-tight">{t.title}</h2>
        <p className="text-[15px] text-gray-600">{t.intro}</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-sm font-semibold text-gray-700">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email"
          className="h-11 rounded-lg border border-gray-300 px-3.5 text-[15px] focus:outline-2 focus:outline-blue-600" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="text-sm font-semibold text-gray-700">Password</label>
        <input id="password" name="password" type="password" required minLength={mode === "signup" ? 8 : 1}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          className="h-11 rounded-lg border border-gray-300 px-3.5 text-[15px] focus:outline-2 focus:outline-blue-600" />
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      <button type="submit" disabled={busy}
        className="h-11 rounded-lg bg-blue-600 text-[15px] font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
        {busy ? "Please wait…" : t.button}
      </button>
      <p className="text-center text-sm text-gray-600">
        {t.switchText} <Link href={t.switchHref} className="font-semibold text-blue-700 hover:underline">{t.switchLink}</Link>
      </p>
      {mode === "login" && (
        <p className="border-t border-gray-200 pt-4 text-[13px] leading-relaxed text-gray-600">
          After 5 failed attempts, login is paused for 15 minutes. Every attempt is logged.
        </p>
      )}
    </form>
  );
}
