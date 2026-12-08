export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // Vercel caps a request at about 4.5 MB

/**
 * Types the browser may show inline on the "view" route. Anything that can
 * run script (HTML, SVG, XML…) is never shown inline: it would run on our
 * own site with the viewer's session (stored XSS).
 */
const PREVIEWABLE = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "text/plain",
]);

export function canPreview(mimeType: string): boolean {
  return PREVIEWABLE.has(mimeType);
}

/** Keeps a readable filename but removes path parts and control characters. */
export function cleanFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f\u007f"]/g, "").trim().slice(0, 200);
  return cleaned || "file";
}

function contentDisposition(kind: "inline" | "attachment", filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, "_");
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

/** Sends file bytes with headers that stop caching and content sniffing. */
export function fileResponse(
  content: Buffer,
  opts: { filename: string; mimeType: string; kind: "inline" | "attachment" },
): Response {
  const headers: Record<string, string> = {
    "Content-Type": opts.kind === "inline" ? opts.mimeType : "application/octet-stream",
    "Content-Length": String(content.length),
    "Content-Disposition": contentDisposition(opts.kind, opts.filename),
    "Cache-Control": "private, no-store", // a revoked user must not get a cached copy
    "X-Content-Type-Options": "nosniff",
  };
  if (opts.kind === "inline" && opts.mimeType !== "application/pdf") {
    // Images and text never need scripts; lock them down completely.
    headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox";
  }
  return new Response(new Uint8Array(content), { status: 200, headers });
}
