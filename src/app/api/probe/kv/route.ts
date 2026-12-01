export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 15;

export async function GET() {
  const base =
    process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token =
    process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!base || !token) {
    return Response.json(
      {
        status: "skipped",
        detail: "KV_REST_API_URL / KV_REST_API_TOKEN is not configured",
      },
      { headers: { "cache-control": "no-store" } },
    );
  }

  const key = `capability-lab:probe:${Date.now()}`;
  const headers = { authorization: `Bearer ${token}` };

  try {
    const set = await fetch(
      `${base}/set/${encodeURIComponent(key)}/${encodeURIComponent("ok")}`,
      { method: "POST", headers },
    );
    const get = await fetch(`${base}/get/${encodeURIComponent(key)}`, {
      headers,
    });
    const del = await fetch(`${base}/del/${encodeURIComponent(key)}`, {
      method: "POST",
      headers,
    });

    const setBody = (await set.json()) as { result?: unknown };
    const getBody = (await get.json()) as { result?: unknown };
    const delBody = (await del.json()) as { result?: unknown };

    if (!set.ok || !get.ok || !del.ok) {
      return Response.json(
        {
          status: "error",
          error: `set=${set.status} get=${get.status} del=${del.status}`,
        },
        { status: 500, headers: { "cache-control": "no-store" } },
      );
    }

    return Response.json(
      {
        status: "ok",
        detail: `SET=${String(setBody.result)} GET=${String(getBody.result)} DEL=${String(delBody.result)}`,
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
