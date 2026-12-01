/**
 * Public, fixed values used by the lab. None of these are production secrets:
 * they exist so the console can run every probe without interactive input.
 * Server routes also accept an environment-variable override, but the built-in
 * probe deliberately uses the demo value so results stay reproducible.
 */
export const LAB_DEMO_SECRETS = {
  cron: "cap-lab-cron",
  revalidate: "cap-lab-revalidate",
  draft: "cap-lab-draft",
  webhook: "cap-lab-webhook",
  session: "cap-lab-session-signing-key",
} as const;

export const LAB_COOKIES = {
  session: "cap_session",
  variant: "cap_variant",
  tenant: "cap_tenant",
  action: "cap_action",
  public: "cap_public",
  httpOnly: "cap_http_only",
} as const;

export const LAB_HEADERS = {
  proxy: "x-cap-proxy",
  proxyPath: "x-cap-proxy-path",
  proxyRuntime: "x-cap-proxy-runtime",
  requestId: "x-cap-request-id",
  tenant: "x-cap-tenant",
  variant: "x-cap-variant",
  response: "x-cap-response",
  runtime: "x-cap-runtime",
  stream: "x-cap-stream",
  after: "x-cap-after",
} as const;

export const LAB_TENANTS = ["acme", "globex", "initech"] as const;
export type LabTenant = (typeof LAB_TENANTS)[number];
