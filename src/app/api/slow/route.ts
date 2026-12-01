export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 10;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requested = Number(url.searchParams.get("ms") ?? "2500");
  const ms = Math.min(Math.max(Number.isFinite(requested) ? requested : 2500, 0), 8000);

  await new Promise((resolve) => setTimeout(resolve, ms));

  return Response.json(
    {
      ok: true,
      sleptMs: ms,
      maxDuration: 10,
      at: new Date().toISOString(),
    },
    {
      headers: {
        "cache-control": "no-store",
        "x-cap-max-duration": "10",
      },
    },
  );
}
