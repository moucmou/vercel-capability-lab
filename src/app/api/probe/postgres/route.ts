export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 20;

export async function GET() {
  const connectionString =
    process.env.POSTGRES_URL ??
    process.env.DATABASE_URL ??
    process.env.POSTGRES_PRISMA_URL;

  if (!connectionString) {
    return Response.json(
      {
        status: "skipped",
        detail: "POSTGRES_URL / DATABASE_URL is not configured",
      },
      { headers: { "cache-control": "no-store" } },
    );
  }

  try {
    const { Client } = await import("pg");
    const needsSsl =
      /sslmode=require/i.test(connectionString) ||
      /neon\.tech/i.test(connectionString);
    const client = new Client({
      connectionString,
      connectionTimeoutMillis: 8000,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });

    await client.connect();
    const result = await client.query<{ ok: number; version: string }>(
      "select 1 as ok, version() as version",
    );
    await client.end();

    return Response.json(
      {
        status: "ok",
        detail: `SELECT 1 = ${result.rows[0]?.ok}; ${String(result.rows[0]?.version).slice(0, 100)}`,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      {
        status: "error",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
