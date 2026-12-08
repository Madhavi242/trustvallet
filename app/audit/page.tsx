import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { formatDate } from "@/components/ui";
import { listAudit, verifyChain } from "@/lib/audit-read";
import { getCurrentUser } from "@/lib/session";

const ACTIONS = ["login", "login_failed", "login_blocked", "logout", "signup", "upload", "view", "download", "share", "revoke", "delete", "denied"];

const ACTION_STYLE: Record<string, string> = {
  denied: "bg-red-100 text-red-800", login_failed: "bg-red-100 text-red-800", login_blocked: "bg-red-100 text-red-800",
  revoke: "bg-orange-50 text-orange-800", download: "bg-emerald-50 text-emerald-700", view: "bg-blue-50 text-blue-700",
  share: "bg-violet-50 text-violet-700",
};

export default async function AuditPage({ searchParams }: PageProps<"/audit">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const documentId = typeof sp.documentId === "string" ? sp.documentId : undefined;
  const action = typeof sp.action === "string" && ACTIONS.includes(sp.action) ? sp.action : undefined;

  const [entries, chain] = await Promise.all([listAudit(user, { documentId, action }), verifyChain()]);
  const td = "px-4 py-3.5 first:pl-5 last:pr-5";

  return (
    <AppShell user={user} active="audit">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-bold tracking-tight">Audit log</h1>
        <p className="text-[15px] text-gray-600">
          {user.role === "admin" ? "Every action in TrustVault." : "Every action on your documents, and your own actions."} Entries cannot be edited or deleted.
        </p>
      </div>

      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-4 ${chain.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"}`}>
        <div className="flex flex-col gap-0.5">
          <span className="text-[15px] font-semibold">{chain.ok ? "Hash chain verified" : `Hash chain broken at entry #${chain.firstBrokenId}`}</span>
          <span className="text-[13px]">
            {chain.entries} entries checked · every entry links to the one before it · {formatDate(chain.checkedAt)}
          </span>
        </div>
        <Link href={`/audit${documentId || action ? `?${new URLSearchParams({ ...(documentId && { documentId }), ...(action && { action }) })}` : ""}`}
          className="rounded-lg border border-current/30 bg-white px-4 py-2 text-sm font-semibold">Verify again</Link>
      </div>

      <form className="flex flex-wrap items-end gap-3" action="/audit">
        {documentId && <input type="hidden" name="documentId" value={documentId} />}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="action" className="text-[13px] font-semibold text-gray-700">Action</label>
          <select id="action" name="action" defaultValue={action ?? ""} className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm">
            <option value="">All actions</option>
            {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <button type="submit" className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white">Filter</button>
        {(documentId || action) && <Link href="/audit" className="h-10 content-center text-sm font-semibold text-blue-700">Clear filters</Link>}
      </form>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className={`${td} font-semibold`}>#</th><th className={`${td} font-semibold`}>Time (IST)</th>
                <th className={`${td} font-semibold`}>Who</th><th className={`${td} font-semibold`}>Action</th>
                <th className={`${td} font-semibold`}>Document</th><th className={`${td} font-semibold`}>Hash</th>
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 && <tr><td colSpan={6} className="px-5 py-8 text-gray-600">No entries yet.</td></tr>}
              {entries.map((e) => (
                <tr key={e.id} className={`border-t border-gray-100 ${e.action === "denied" ? "bg-red-50/60" : ""}`}>
                  <td className={`${td} text-gray-600`}>{e.id}</td>
                  <td className={td}>{formatDate(e.created_at)}</td>
                  <td className={td}>{e.actor_email ?? <span className="text-gray-500">{typeof e.detail.email === "string" ? e.detail.email : "–"}</span>}</td>
                  <td className={td}>
                    <span className={`rounded-full px-2.5 py-1 text-[13px] font-semibold ${ACTION_STYLE[e.action] ?? "bg-gray-100 text-gray-700"}`}>
                      {e.action}{typeof e.detail.attempted === "string" ? ` · ${e.detail.attempted}` : ""}
                      {typeof e.detail.level === "string" ? ` · ${e.detail.level}` : ""}
                    </span>
                  </td>
                  <td className={`${td} break-all`}>
                    {e.filename ?? (e.document_id ? <span className="text-gray-500">{e.document_id.slice(0, 8)}…</span> : "–")}
                    {e.target_email ? ` → ${e.target_email}` : ""}
                  </td>
                  <td className={`${td} font-mono text-[13px] text-gray-600`}>{e.hash.slice(0, 4)}…{e.hash.slice(-4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-gray-200 px-5 py-3.5 text-[13px] text-gray-600">Newest first · read-only · showing up to 200 entries</p>
      </section>
    </AppShell>
  );
}
