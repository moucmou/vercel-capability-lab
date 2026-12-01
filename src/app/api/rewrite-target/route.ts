export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  return Response.json(
    {
      ok: true,
      rewriteTarget: true,
      marker: "NEXT_CONFIG_REWRITE_TARGET",
      path: url.pathname,
      query: Object.fromEntries(url.searchParams.entries()),
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "cache-control": "no-store",
        "x-cap-rewrite-target": "next-config",
      },
    },
  );
}
