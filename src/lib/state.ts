export const INSTANCE_ID = crypto.randomUUID();

export type AfterJob = {
  id: string;
  createdAt: string;
  completedAt: string | null;
  runtime: string | null;
  instanceId: string;
};

const afterJobs = new Map<string, AfterJob>();

export function createAfterJob(id: string): AfterJob {
  const job: AfterJob = {
    id,
    createdAt: new Date().toISOString(),
    completedAt: null,
    runtime: process.env.NEXT_RUNTIME ?? "nodejs",
    instanceId: INSTANCE_ID,
  };
  afterJobs.set(id, job);
  return job;
}

export function completeAfterJob(id: string) {
  const job = afterJobs.get(id);
  if (job) job.completedAt = new Date().toISOString();
}

export function getAfterJob(id: string): AfterJob | null {
  return afterJobs.get(id) ?? null;
}

export type CronRun = {
  path: string;
  at: string;
  runtime: string;
  region: string | null;
  userAgent: string | null;
  requestId: string | null;
};

const cronRuns = new Map<string, CronRun>();

export function recordCronRun(name: string, request: Request): CronRun {
  const run: CronRun = {
    path: new URL(request.url).pathname,
    at: new Date().toISOString(),
    runtime: process.env.NEXT_RUNTIME ?? "nodejs",
    region: process.env.VERCEL_REGION ?? null,
    userAgent: request.headers.get("user-agent"),
    requestId:
      request.headers.get("x-vercel-id") ??
      request.headers.get("x-request-id") ??
      request.headers.get("eo-request-id"),
  };
  cronRuns.set(name, run);
  return run;
}

export function getCronRun(name: string): CronRun | null {
  return cronRuns.get(name) ?? null;
}

let actionCount = 0;

export function bumpActionCount() {
  actionCount += 1;
  return actionCount;
}

export function getActionCount() {
  return actionCount;
}
