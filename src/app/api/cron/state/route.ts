import { getCronRun } from "@/lib/state";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return Response.json(
    {
      ok: true,
      schedules: [
        { job: "heartbeat", path: "/api/cron/heartbeat", schedule: "0 0 * * * (UTC)" },
        { job: "digest", path: "/api/cron/digest", schedule: "0 1 * * * (UTC)" },
      ],
      runs: {
        heartbeat: getCronRun("heartbeat"),
        digest: getCronRun("digest"),
      },
      note: "A run only appears after the scheduler or a manual request authorizes with the bearer token.",
      timestamp: new Date().toISOString(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
