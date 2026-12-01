export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 10;

export async function POST(request: Request) {
  const buffer = await request.arrayBuffer();

  return Response.json(
    {
      ok: true,
      bytes: buffer.byteLength,
      fiveMegabytes: buffer.byteLength >= 5 * 1024 * 1024,
      note: "If the platform rejects the request before this handler runs, the probe observes a 413 or a closed connection.",
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "cache-control": "no-store",
        "x-cap-body-limit": "handler-reached",
      },
    },
  );
}
