export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return Response.json(
    {
      ok: false,
      error: "INTENTIONAL_500",
      message: "This endpoint deliberately fails to test platform error handling.",
      timestamp: new Date().toISOString(),
    },
    {
      status: 500,
      headers: {
        "cache-control": "no-store",
        "x-cap-error": "intentional",
      },
    },
  );
}
