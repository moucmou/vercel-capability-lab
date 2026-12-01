export async function register() {
  globalThis.__CAP_INSTRUMENTATION__ = {
    loadedAt: new Date().toISOString(),
    runtime: process.env.NEXT_RUNTIME ?? "nodejs",
  };
}

export async function onRequestError(
  error: unknown,
  request: { path?: string; method?: string },
  context: { routePath?: string; routerKind?: string; routeType?: string },
) {
  console.error("[capability-lab] request error", {
    path: request.path,
    method: request.method,
    routePath: context.routePath,
    routerKind: context.routerKind,
    routeType: context.routeType,
    message: error instanceof Error ? error.message : String(error),
  });
}
