export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET() {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    return Response.json(
      {
        status: "skipped",
        detail: "BLOB_READ_WRITE_TOKEN is not configured",
      },
      { headers: { "cache-control": "no-store" } },
    );
  }

  try {
    const { put, head, del } = await import("@vercel/blob");
    const pathname = `capability-lab/probe-${Date.now()}-${crypto.randomUUID()}.txt`;
    const value = `capability-lab blob probe ${new Date().toISOString()}`;
    const created = await put(pathname, value, {
      access: "public",
      token,
      contentType: "text/plain",
      addRandomSuffix: false,
    });
    const meta = await head(created.url, { token });
    await del(created.url, { token });

    return Response.json(
      {
        status: "ok",
        detail: `put/head/del ${meta.size} bytes at ${meta.pathname ?? pathname}`,
        size: meta.size,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      {
        status: "error",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
