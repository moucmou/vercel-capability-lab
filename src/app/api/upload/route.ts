import { toHex } from "@/lib/hash";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";

  if (!contentType.includes("multipart/form-data")) {
    return Response.json(
      { ok: false, error: "MULTIPART_REQUIRED" },
      { status: 415, headers: { "cache-control": "no-store" } },
    );
  }

  const form = await request.formData();
  const file = form.get("file");

  if (!(file instanceof File)) {
    return Response.json(
      { ok: false, error: "FILE_REQUIRED" },
      { status: 400, headers: { "cache-control": "no-store" } },
    );
  }

  if (file.size > MAX_BYTES) {
    return Response.json(
      {
        ok: false,
        error: "FILE_TOO_LARGE",
        limitBytes: MAX_BYTES,
        size: file.size,
      },
      { status: 413, headers: { "cache-control": "no-store" } },
    );
  }

  const bytes = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

  return Response.json(
    {
      ok: true,
      name: safeName,
      size: file.size,
      type: file.type || "application/octet-stream",
      sha256: toHex(digest),
      persisted: false,
      note: "Metadata-only mock upload. Use a real object store in production.",
      timestamp: new Date().toISOString(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
