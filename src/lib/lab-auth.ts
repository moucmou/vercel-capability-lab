export function bearerToken(request: Request): string | null {
  const value = request.headers.get("authorization") ?? "";
  if (!value.toLowerCase().startsWith("bearer ")) return null;
  return value.slice(7).trim() || null;
}

/**
 * Accepts the fixed demo value so unattended probes keep working, and the
 * environment value so the platform's own scheduler/webhook can authenticate.
 */
export function isLabAuthorized(
  request: Request,
  envName: string,
  demoValue: string,
): boolean {
  const token = bearerToken(request);
  if (!token) return false;
  const allowed = new Set(
    [demoValue, process.env[envName]].filter(
      (value): value is string => Boolean(value),
    ),
  );
  return allowed.has(token);
}
