import Link from "next/link";
import type { CurrentUser } from "@/lib/session";
import { Logo } from "./Logo";
import { LogoutButton } from "./LogoutButton";

type Section = "documents" | "audit";

export function AppShell({ user, active, children }: { user: CurrentUser; active: Section; children: React.ReactNode }) {
  const link = (section: Section) =>
    `rounded-lg p-3 text-[15px] ${active === section ? "bg-slate-800 font-semibold text-slate-50" : "text-slate-300 hover:bg-slate-800/60"}`;

  return (
    <div className="flex min-h-screen flex-wrap">
      <nav aria-label="Main" className="flex w-full flex-col gap-1.5 bg-slate-900 px-4 py-7 text-slate-200 md:min-h-screen md:w-64">
        <div className="px-3 pb-6"><Logo size={26} /></div>
        <Link href="/dashboard" className={link("documents")}>My documents</Link>
        <Link href="/audit" className={link("audit")}>Audit log</Link>
        <div className="mt-auto flex flex-col gap-1 border-t border-slate-800 px-3 pt-4">
          <span className="truncate text-sm font-semibold text-slate-50">{user.email}</span>
          {user.role === "admin" && <span className="text-xs font-semibold uppercase tracking-wide text-amber-300">Admin</span>}
          <LogoutButton />
        </div>
      </nav>
      <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-8 px-6 py-10 md:px-12">{children}</main>
    </div>
  );
}
