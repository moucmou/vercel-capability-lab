import { INSTANCE_ID, getAfterJob } from "@/lib/state";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id") ?? "";
  const job = getAfterJob(id);

  if (!job) {
    return Response.json(
      { ok: false, found: false, id, instanceId: INSTANCE_ID },
      { status: 404, headers: { "cache-control": "no-store" } },
    );
  }

  return Response.json(
    { ok: true, found: true, ...job, instanceId: INSTANCE_ID },
    { headers: { "cache-control": "no-store" } },
  );
}
