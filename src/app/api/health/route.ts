import { getRequestId, getRuntimeIdentity } from "@/lib/identity";
import { INSTANCE_ID } from "@/lib/state";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const identity = getRuntimeIdentity(request.headers);

  return Response.json(
    {
      status: "ok",
      service: "vercel-capability-lab",
      runtime: process.env.NEXT_RUNTIME ?? "nodejs",
      node: process.version,
      instanceId: INSTANCE_ID,
      platform: identity.platform,
      environment: identity.environment,
      deploymentId: identity.deploymentId,
      region: identity.region,
      commit: identity.commit,
      branch: identity.branch,
      repo: identity.repo,
      label: identity.label,
      publicLabel: identity.publicLabel,
      requestId: getRequestId(request.headers),
      country:
        request.headers.get("x-vercel-ip-country") ??
        request.headers.get("cf-ipcountry") ??
        request.headers.get("eo-ip-country") ??
        null,
      proxy: request.headers.get("x-cap-proxy"),
      tenant: request.headers.get("x-cap-tenant"),
      variant: request.headers.get("x-cap-variant"),
      instrumentationLoadedAt:
        globalThis.__CAP_INSTRUMENTATION__?.loadedAt ?? null,
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "cache-control": "no-store",
        "x-cap-runtime": "nodejs",
        "x-cap-instance": INSTANCE_ID,
      },
    },
  );
}
