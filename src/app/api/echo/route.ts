export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const maxDuration = 10;

type Received =
  | Record<string, unknown>
  | { textLength: number; preview: string };

async function handle(request: Request) {
  const url = new URL(request.url);
  const contentType = request.headers.get("content-type") ?? "";
  let received: Received = {};
  let bytes = 0;

  if (request.method !== "GET" && request.method !== "HEAD") {
    const text = await request.text();
    bytes = new TextEncoder().encode(text).byteLength;
    if (text) {
      if (contentType.includes("application/json")) {
        try {
          received = JSON.parse(text) as Record<string, unknown>;
        } catch {
          received = { textLength: text.length, preview: text.slice(0, 200) };
        }
      } else if (contentType.includes("application/x-www-form-urlencoded")) {
        received = Object.fromEntries(new URLSearchParams(text));
      } else {
        received = { textLength: text.length, preview: text.slice(0, 200) };
      }
    }
  }

  return Response.json(
    {
      ok: true,
      method: request.method,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams.entries()),
      received,
      bytes,
      contentType,
      rewritten: url.searchParams.get("rewritten"),
      proxyRewrite: url.searchParams.get("proxyRewrite"),
      proxy: {
        hit: request.headers.get("x-cap-proxy"),
        path: request.headers.get("x-cap-proxy-path"),
        runtime: request.headers.get("x-cap-proxy-runtime"),
        requestId: request.headers.get("x-cap-request-id"),
        tenant: request.headers.get("x-cap-tenant"),
        variant: request.headers.get("x-cap-variant"),
      },
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "cache-control": "no-store",
        "x-cap-response": "echo",
        "x-cap-runtime": "nodejs",
      },
    },
  );
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
