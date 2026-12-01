export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  return Response.json(
    {
      ok: true,
      noProxy: true,
      sawProxyHeader: request.headers.get("x-cap-proxy"),
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "cache-control": "no-store",
        "x-cap-no-proxy": "1",
      },
    },
  );
}
