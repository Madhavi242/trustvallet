import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { Badge, Card, formatDate } from "@/components/ui";
import { UploadButton } from "@/components/UploadButton";
import { formatBytes, listOwned, listSharedWith } from "@/lib/documents";
import { getCurrentUser } from "@/lib/session";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [owned, shared] = await Promise.all([listOwned(user.id), listSharedWith(user.id)]);
  const th = "px-4 py-3 font-semibold first:pl-6 last:pr-6";
  const td = "px-4 py-4 first:pl-6 last:pr-6";

  return (
    <AppShell user={user} active="documents">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-3xl font-bold tracking-tight">My documents</h1>
          <p className="text-[15px] text-gray-600">Files you own are private until you share them.</p>
        </div>
        <UploadButton />
      </div>

      <Card title="Owned by me" aside={`${owned.length} ${owned.length === 1 ? "file" : "files"} · max 4 MB each`}>
        {owned.length === 0 ? (
          <p className="px-6 py-8 text-gray-600">No files yet. Upload one to get started.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr><th className={th}>Name</th><th className={th}>Size</th><th className={th}>Shared with</th><th className={th}>Uploaded</th><th className={th}><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {owned.map((doc) => (
                  <tr key={doc.id} className="border-t border-gray-100">
                    <td className={`${td} font-semibold`}><Link href={`/documents/${doc.id}`} className="hover:underline">{doc.filename}</Link></td>
                    <td className={`${td} text-gray-600`}>{formatBytes(doc.size_bytes)}</td>
                    <td className={td}>
                      {doc.share_count === 0 ? <Badge kind="private" /> : <Badge kind="shared">{doc.share_count} {doc.share_count === 1 ? "person" : "people"}</Badge>}
                    </td>
                    <td className={`${td} text-gray-600`}>{formatDate(doc.created_at)}</td>
                    <td className={`${td} text-right`}><Link href={`/documents/${doc.id}`} className="font-semibold text-blue-700 hover:underline">Manage</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Shared with me" aside={`${shared.length} ${shared.length === 1 ? "file" : "files"}`}>
        {shared.length === 0 ? (
          <p className="px-6 py-8 text-gray-600">Nothing has been shared with you yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr><th className={th}>Name</th><th className={th}>Owner</th><th className={th}>Your access</th><th className={`${th} text-right`}>Actions</th></tr>
              </thead>
              <tbody>
                {shared.map((doc) => (
                  <tr key={doc.id} className="border-t border-gray-100">
                    <td className={`${td} font-semibold`}><Link href={`/documents/${doc.id}`} className="hover:underline">{doc.filename}</Link></td>
                    <td className={`${td} text-gray-600`}>{doc.owner_email}</td>
                    <td className={td}><Badge kind={doc.level} /></td>
                    <td className={`${td} text-right`}>
                      <span className="inline-flex gap-4">
                        <Link href={`/documents/${doc.id}`} className="font-semibold text-blue-700 hover:underline">View</Link>
                        {doc.level === "download" && (
                          <a href={`/api/documents/${doc.id}/download`} className="font-semibold text-blue-700 hover:underline">Download</a>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </AppShell>
  );
}
