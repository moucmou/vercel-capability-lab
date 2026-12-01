export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization",
  "access-control-max-age": "86400",
  "cache-control": "no-store",
} as const;

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

export async function GET(request: Request) {
  return Response.json(
    {
      ok: true,
      origin: request.headers.get("origin"),
      cors: "open",
      timestamp: new Date().toISOString(),
    },
    { headers: CORS_HEADERS },
  );
}
