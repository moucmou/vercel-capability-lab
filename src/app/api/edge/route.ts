export const dynamic = "force-dynamic";
export const runtime = "edge";

export async function GET(request: Request) {
  return Response.json(
    {
      ok: true,
      runtime: process.env.NEXT_RUNTIME ?? "edge",
      deprecated: true,
      region: process.env.VERCEL_REGION ?? null,
      country:
        request.headers.get("x-vercel-ip-country") ??
        request.headers.get("cf-ipcountry") ??
        request.headers.get("eo-ip-country") ??
        null,
      requestId:
        request.headers.get("x-vercel-id") ??
        request.headers.get("x-request-id") ??
        request.headers.get("eo-request-id"),
      userAgent: request.headers.get("user-agent"),
      platform: process.env.VERCEL ? "vercel" : "other",
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "cache-control": "no-store",
        "x-cap-runtime": process.env.NEXT_RUNTIME ?? "edge",
      },
    },
  );
}
