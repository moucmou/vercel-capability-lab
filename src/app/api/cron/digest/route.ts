import { isLabAuthorized } from "@/lib/lab-auth";
import { LAB_DEMO_SECRETS } from "@/lib/lab-constants";
import { recordCronRun } from "@/lib/state";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!isLabAuthorized(request, "CRON_SECRET", LAB_DEMO_SECRETS.cron)) {
    return Response.json(
      { ok: false, error: "UNAUTHORIZED" },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }

  const run = recordCronRun("digest", request);

  return Response.json(
    {
      ok: true,
      job: "digest",
      schedule: "0 1 * * * (UTC)",
      run,
      digest: {
        generatedAt: new Date().toISOString(),
        recipients: ["ops@capability.test"],
        note: "Mock digest. Replace with a durable queue in production.",
      },
    },
    { headers: { "cache-control": "no-store" } },
  );
}
