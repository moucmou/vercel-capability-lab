import type { RuntimeIdentity } from "@/lib/capability-types";

type HeaderReader = {
  get(name: string): string | null;
};

export function getRequestId(headers: HeaderReader) {
  return (
    headers.get("x-vercel-id") ??
    headers.get("x-request-id") ??
    headers.get("eo-request-id") ??
    headers.get("x-amz-cf-id") ??
    null
  );
}

export function getRuntimeIdentity(headers: HeaderReader): RuntimeIdentity {
  return {
    app: "vercel-capability-lab",
    platform: process.env.VERCEL ? "vercel" : "other",
    environment:
      process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "unknown",
    deploymentId: process.env.VERCEL_DEPLOYMENT_ID ?? null,
    region: process.env.VERCEL_REGION ?? null,
    commit:
      process.env.VERCEL_GIT_COMMIT_SHA ??
      process.env.NEXT_PUBLIC_GIT_COMMIT_SHA ??
      null,
    branch: process.env.VERCEL_GIT_COMMIT_REF ?? null,
    repo: process.env.VERCEL_GIT_REPO_SLUG ?? null,
    productionUrl: process.env.VERCEL_PROJECT_PRODUCTION_URL ?? null,
    deploymentUrl: process.env.VERCEL_URL ?? null,
    host: headers.get("host"),
    protocol: headers.get("x-forwarded-proto"),
    country:
      headers.get("x-vercel-ip-country") ??
      headers.get("cf-ipcountry") ??
      headers.get("eo-ip-country") ??
      null,
    requestId: getRequestId(headers),
    node: process.version,
    nextRuntime: process.env.NEXT_RUNTIME ?? null,
    label: process.env.LAB_ENV_LABEL ?? null,
    publicLabel: process.env.NEXT_PUBLIC_LAB_ENV ?? null,
    buildStamp: process.env.NEXT_PUBLIC_BUILD_STAMP ?? null,
    instrumentationLoadedAt:
      globalThis.__CAP_INSTRUMENTATION__?.loadedAt ?? null,
    capturedAt: new Date().toISOString(),
  };
}
