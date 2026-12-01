export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const headers = Object.fromEntries(request.headers.entries());

  return Response.json(
    {
      ok: true,
      url: request.url,
      headers,
      proxy: {
        "x-cap-proxy": headers["x-cap-proxy"] ?? null,
        "x-cap-proxy-path": headers["x-cap-proxy-path"] ?? null,
        "x-cap-proxy-runtime": headers["x-cap-proxy-runtime"] ?? null,
        "x-cap-request-id": headers["x-cap-request-id"] ?? null,
        "x-cap-tenant": headers["x-cap-tenant"] ?? null,
        "x-cap-variant": headers["x-cap-variant"] ?? null,
      },
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "cache-control": "no-store",
        "x-cap-runtime": "nodejs",
      },
    },
  );
}
