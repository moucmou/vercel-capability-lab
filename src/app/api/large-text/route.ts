export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const LINE =
  "capability-lab compression sample: the quick brown fox jumps over the lazy dog 0123456789\n";

export async function GET() {
  const text = LINE.repeat(Math.ceil((32 * 1024) / LINE.length)).slice(0, 32 * 1024);
  return new Response(text, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-cap-bytes": String(new TextEncoder().encode(text).byteLength),
    },
  });
}
