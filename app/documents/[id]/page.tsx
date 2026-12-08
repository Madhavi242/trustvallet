import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { DeleteDocumentButton, RevokeButton, ShareForm } from "@/components/ShareControls";
import { Badge, formatDate } from "@/components/ui";
import { refuse } from "@/lib/audit";
import { listAuditForDocument } from "@/lib/audit-read";
import { authorize } from "@/lib/authorize";
import { formatBytes, listShares } from "@/lib/documents";
import { canPreview } from "@/lib/files";
import { getCurrentUser } from "@/lib/session";

const ACTION_TEXT: Record<string, string> = {
  upload: "uploaded", view: "viewed", download: "downloaded", share: "shared", revoke: "revoked access",
  delete: "deleted", denied: "was refused",
};

export default async function DocumentPage({ params }: PageProps<"/documents/[id]">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;

  // Same server-side check as the API. No access = the same 404 as "does not exist".
  const access = await authorize(user, id, "view");
  if (!access.ok) {
    await refuse(user.id, id, "open_page");
    notFound();
  }

  const { doc } = access;
  const canManage = access.level === "owner" || access.level === "admin";
  const canDownload = access.level !== "view";
  const [shares, activity] = canManage
    ? await Promise.all([listShares(id), listAuditForDocument(id)])
    : [[], []];

  return (
    <AppShell user={user} active="documents">
      <Link href="/dashboard" className="text-sm font-semibold text-blue-700 hover:underline">← My documents</Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="break-all text-2xl font-bold tracking-tight">{doc.filename}</h1>
          <p className="text-sm text-gray-600">
            {formatBytes(doc.size_bytes)} · Uploaded {formatDate(doc.created_at)} · Your access: <Badge kind={access.level} />
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canDownload && (
            <a href={`/api/documents/${doc.id}/download`}
              className="flex h-11 items-center rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold hover:bg-gray-50">
              Download
            </a>
          )}
          {canManage && <DeleteDocumentButton documentId={doc.id} filename={doc.filename} />}
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Preview" className="flex min-w-0 flex-[3_1_420px] flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6">
          <h2 className="text-[17px] font-semibold">Preview</h2>
          {canPreview(doc.mime_type) ? (
            <iframe src={`/api/documents/${doc.id}/view`} title={`Preview of ${doc.filename}`}
              className="h-[560px] w-full rounded-lg border border-gray-200 bg-gray-50" />
          ) : (
            <p className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-8 text-sm text-gray-600">
              Preview isn&apos;t available for this file type ({doc.mime_type}).
              {canDownload ? " Use Download to open it." : " Ask the owner for download access to open it."}
            </p>
          )}
        </section>

        {canManage && (
          <div className="flex min-w-0 flex-[2_1_340px] flex-col gap-6">
            <section className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6">
              <h2 className="text-[17px] font-semibold">Share this document</h2>
              <ShareForm documentId={doc.id} />
            </section>

            <section className="flex flex-col gap-1 rounded-2xl border border-gray-200 bg-white p-6">
              <h2 className="mb-2 text-[17px] font-semibold">People with access</h2>
              {shares.length === 0 && <p className="py-2 text-sm text-gray-600">Only you. This document is private.</p>}
              {shares.map((share) => (
                <div key={share.user_id} className="flex items-center justify-between gap-3 border-b border-gray-100 py-3 last:border-0">
                  <span className="min-w-0 truncate text-[15px] font-semibold">{share.email}</span>
                  <span className="flex items-center gap-3">
                    <Badge kind={share.level} />
                    <RevokeButton documentId={doc.id} userId={share.user_id} email={share.email} />
                  </span>
                </div>
              ))}
              <p className="mt-2 text-[13px] leading-relaxed text-gray-600">
                Revoking takes effect on their next request, including links they already have.
              </p>
            </section>

            <section className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-semibold">Recent activity</h2>
                <Link href={`/audit?documentId=${doc.id}`} className="text-sm font-semibold text-blue-700 hover:underline">Full audit log</Link>
              </div>
              <ul className="flex flex-col gap-2 text-sm text-gray-700">
                {activity.slice(0, 6).map((entry) => (
                  <li key={entry.id}>
                    <strong>{entry.actor_email ?? "Someone"}</strong> {ACTION_TEXT[entry.action] ?? entry.action}
                    {entry.target_email ? ` (${entry.target_email})` : ""} · {formatDate(entry.created_at)}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
