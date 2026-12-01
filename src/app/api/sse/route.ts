export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const encoder = new TextEncoder();
  const startedAt = Date.now();

  const stream = new ReadableStream({
    async start(controller) {
      for (let index = 1; index <= 4; index += 1) {
        controller.enqueue(
          encoder.encode(
            `event: tick\ndata: ${JSON.stringify({
              index,
              elapsedMs: Date.now() - startedAt,
              at: new Date().toISOString(),
            })}\n\n`,
          ),
        );
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
      controller.enqueue(
        encoder.encode(
          `event: done\ndata: ${JSON.stringify({
            elapsedMs: Date.now() - startedAt,
          })}\n\n`,
        ),
      );
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store",
      "x-cap-stream": "sse",
    },
  });
}
