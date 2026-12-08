"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

const MAX_BYTES = 4 * 1024 * 1024;

export function UploadButton() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    // A quick check for the user; the server enforces the real limit.
    if (file.size > MAX_BYTES) {
      setStatus("That file is larger than 4 MB.");
      return;
    }
    setBusy(true);
    setStatus(null);
    const body = new FormData();
    body.append("file", file);
    const res = await fetch("/api/documents", { method: "POST", body });
    setBusy(false);
    if (input.current) input.current.value = "";
    if (res.ok) {
      setStatus(`Uploaded ${file.name}. It is private until you share it.`);
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setStatus(data.error ?? "Upload failed.");
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <label className={`flex h-11 cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 text-[15px] font-semibold text-white hover:bg-blue-700 ${busy ? "opacity-60" : ""}`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4M6 10l6-6 6 6M4 20h16" /></svg>
        {busy ? "Uploading…" : "Upload file"}
        <input ref={input} type="file" className="sr-only" disabled={busy}
          onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </label>
      {status && <p role="status" className="text-sm text-gray-700">{status}</p>}
    </div>
  );
}
