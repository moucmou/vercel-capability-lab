export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 15;

export async function GET() {
  const raw = process.env.EDGE_CONFIG;
  if (!raw) {
    return Response.json(
      { status: "skipped", detail: "EDGE_CONFIG is not configured" },
      { headers: { "cache-control": "no-store" } },
    );
  }

  try {
    const connection = new URL(raw);
    const itemUrl = new URL(connection.toString());
    itemUrl.pathname = `${connection.pathname.replace(/\/$/, "")}/item/capabilityLab`;
    const response = await fetch(itemUrl, {
      headers: { accept: "application/json" },
      cache: "no-store",
    });

    if (response.status === 404) {
      return Response.json(
        {
          status: "ok",
          detail: "Edge Config connected; key 'capabilityLab' is absent",
        },
        { headers: { "cache-control": "no-store" } },
      );
    }

    if (!response.ok) {
      return Response.json(
        {
          status: "error",
          error: `Edge Config read failed with HTTP ${response.status}`,
        },
        { status: 500, headers: { "cache-control": "no-store" } },
      );
    }

    const text = await response.text();
    return Response.json(
      {
        status: "ok",
        detail: `Edge Config read ${text.length} bytes`,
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
