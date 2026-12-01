export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ALLOWED = new Set([200, 201, 204, 400, 401, 403, 404, 418, 429, 500, 503]);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requested = Number(url.searchParams.get("code") ?? "200");
  const code = ALLOWED.has(requested) ? requested : 400;

  return Response.json(
    {
      ok: code < 400,
      code,
      requested,
      timestamp: new Date().toISOString(),
    },
    {
      status: code,
      headers: {
        "cache-control": "no-store",
        "x-cap-status": String(code),
      },
    },
  );
}
