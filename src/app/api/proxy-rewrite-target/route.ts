export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  return Response.json(
    {
      ok: true,
      proxyRewriteTarget: true,
      marker: "PROXY_REWRITE_TARGET",
      path: url.pathname,
      query: Object.fromEntries(url.searchParams.entries()),
      proxy: {
        hit: request.headers.get("x-cap-proxy"),
        requestId: request.headers.get("x-cap-request-id"),
        tenant: request.headers.get("x-cap-tenant"),
        variant: request.headers.get("x-cap-variant"),
      },
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "cache-control": "no-store",
        "x-cap-rewrite-target": "proxy",
      },
    },
  );
}
