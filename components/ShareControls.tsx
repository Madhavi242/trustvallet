"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// These controls are only shown to the owner, but hiding them is NOT the
// security: every request below is checked again by authorize() on the server.

export function ShareForm({ documentId }: { documentId: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    setBusy(true);
    setMessage(null);
    const res = await fetch(`/api/documents/${documentId}/shares`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), level: form.get("level") }),
    });
    setBusy(false);
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setMessage({ ok: true, text: `Shared with ${data.share.email}.` });
      formEl.reset();
      router.refresh();
    } else {
      setMessage({ ok: false, text: data.error ?? "Could not share." });
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="share-email" className="text-sm font-semibold text-gray-700">Colleague&apos;s email</label>
        <input id="share-email" name="email" type="email" required placeholder="name@example.com"
          className="h-11 rounded-lg border border-gray-300 px-3.5 text-[15px] focus:outline-2 focus:outline-blue-600" />
      </div>
      <div className="flex flex-wrap items-end gap-2.5">
        <div className="flex flex-[1_1_160px] flex-col gap-1.5">
          <label htmlFor="share-level" className="text-sm font-semibold text-gray-700">Permission</label>
          <select id="share-level" name="level" defaultValue="view"
            className="h-11 rounded-lg border border-gray-300 bg-white px-3 text-[15px] focus:outline-2 focus:outline-blue-600">
            <option value="view">View only</option>
            <option value="download">Can download</option>
          </select>
        </div>
        <button type="submit" disabled={busy}
          className="h-11 rounded-lg bg-blue-600 px-5 text-[15px] font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
          {busy ? "Sharing…" : "Share"}
        </button>
      </div>
      {message && (
        <p role="status" className={`rounded-lg px-3 py-2 text-sm ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
          {message.text}
        </p>
      )}
    </form>
  );
}

export function RevokeButton({ documentId, userId, email }: { documentId: string; userId: string; email: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function revoke() {
    setBusy(true);
    const res = await fetch(`/api/documents/${documentId}/shares/${userId}`, { method: "DELETE" });
    setBusy(false);
    if (res.ok) router.refresh();
  }

  return (
    <button type="button" onClick={revoke} disabled={busy} aria-label={`Revoke access for ${email}`}
      className="h-9 rounded-lg border border-red-200 bg-white px-3 text-[13px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
      {busy ? "Revoking…" : "Revoke"}
    </button>
  );
}

export function DeleteDocumentButton({ documentId, filename }: { documentId: string; filename: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    const res = await fetch(`/api/documents/${documentId}`, { method: "DELETE" });
    setBusy(false);
    if (res.ok) {
      router.replace("/dashboard");
      router.refresh();
    }
  }

  const base = "h-11 rounded-lg px-4 text-sm font-semibold disabled:opacity-60";
  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className={`${base} border border-red-200 bg-white text-red-700 hover:bg-red-50`}>
        Delete
      </button>
    );
  }
  return (
    <span className="flex items-center gap-2">
      <span className="text-sm text-gray-700">Delete {filename} for everyone?</span>
      <button type="button" onClick={remove} disabled={busy} className={`${base} bg-red-600 text-white hover:bg-red-700`}>
        {busy ? "Deleting…" : "Yes, delete"}
      </button>
      <button type="button" onClick={() => setConfirming(false)} className={`${base} border border-gray-300 bg-white`}>Cancel</button>
    </span>
  );
}
