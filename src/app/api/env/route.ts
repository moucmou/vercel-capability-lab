export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Reports only names, presence and non-sensitive labels. Secret values are
 * never serialized into the response.
 */
export async function GET() {
  const secrets = {
    auth: { present: Boolean(process.env.AUTH_SECRET) },
    cron: { present: Boolean(process.env.CRON_SECRET) },
    revalidate: { present: Boolean(process.env.REVALIDATE_SECRET) },
    draft: { present: Boolean(process.env.DRAFT_SECRET) },
    webhook: { present: Boolean(process.env.WEBHOOK_SECRET) },
  };

  return Response.json(
    {
      ok: true,
      label: process.env.LAB_ENV_LABEL ?? null,
      publicLabel: process.env.NEXT_PUBLIC_LAB_ENV ?? null,
      buildStamp: process.env.NEXT_PUBLIC_BUILD_STAMP ?? null,
      nodeEnv: process.env.NODE_ENV ?? null,
      secrets,
      storage: {
        blob: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
        kv: Boolean(
          (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL) &&
            (process.env.KV_REST_API_TOKEN ||
              process.env.UPSTASH_REDIS_REST_TOKEN),
        ),
        edgeConfig: Boolean(process.env.EDGE_CONFIG),
        postgres: Boolean(
          process.env.POSTGRES_URL ||
            process.env.DATABASE_URL ||
            process.env.POSTGRES_PRISMA_URL,
        ),
        aiGateway: Boolean(process.env.AI_GATEWAY_API_KEY),
      },
      system: {
        vercel: Boolean(process.env.VERCEL),
        vercelEnv: process.env.VERCEL_ENV ?? null,
        vercelRegion: process.env.VERCEL_REGION ?? null,
        vercelDeploymentId: process.env.VERCEL_DEPLOYMENT_ID ?? null,
        vercelUrl: process.env.VERCEL_URL ?? null,
        vercelGitCommitSha: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
      },
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "cache-control": "no-store",
        "x-cap-runtime": "nodejs",
      },
    },
  );
}
