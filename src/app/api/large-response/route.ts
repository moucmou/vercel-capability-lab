export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const BLOCK = "CAPABILITY-LAB-LARGE-RESPONSE-0123456789abcdef\n";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requested = Number(url.searchParams.get("kb") ?? "1024");
  const kb = Math.min(Math.max(Number.isFinite(requested) ? requested : 1024, 1), 2048);
  const target = kb * 1024;
  const text = BLOCK.repeat(Math.ceil(target / BLOCK.length)).slice(0, target);

  return new Response(text, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-cap-kb": String(kb),
    },
  });
}
