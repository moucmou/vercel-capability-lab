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
            `chunk-${index}|elapsed=${Date.now() - startedAt}ms\n`,
          ),
        );
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
      controller.enqueue(
        encoder.encode(`done|elapsed=${Date.now() - startedAt}ms\n`),
      );
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-cap-stream": "1",
    },
  });
}
