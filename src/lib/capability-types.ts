export type CapabilityCategory =
  | "delivery"
  | "rendering"
  | "functions"
  | "edge"
  | "cache"
  | "data"
  | "security"
  | "platform"
  | "observability";

export const CATEGORY_META: Record<
  CapabilityCategory,
  { label: string; short: string; description: string }
> = {
  delivery: {
    label: "交付与内容分发",
    short: "Delivery",
    description: "静态资产、CDN 缓存、压缩、重定向、图片与元数据",
  },
  rendering: {
    label: "渲染与路由",
    short: "Rendering",
    description: "SSG、SSR、ISR、流式渲染、动态路由、错误与草稿模式",
  },
  functions: {
    label: "函数与 API",
    short: "Functions",
    description: "Route Handler 运行时、请求体、超时、后台任务、Cron 端点",
  },
  edge: {
    label: "Proxy 与边缘",
    short: "Edge",
    description: "Middleware/Proxy、请求头注入、地理信息、A/B、边缘运行时",
  },
  cache: {
    label: "缓存与失效",
    short: "Cache",
    description: "静态缓存头、ISR、unstable_cache、按路径/标签主动失效",
  },
  data: {
    label: "数据与平台服务",
    short: "Data",
    description: "Blob、KV、Edge Config、Postgres、AI Gateway、Flags",
  },
  security: {
    label: "认证与安全",
    short: "Security",
    description: "签名 Cookie、登录门禁、Webhook HMAC、CORS、安全响应头",
  },
  platform: {
    label: "平台与构建",
    short: "Platform",
    description: "部署身份、环境变量、区域、Vercel 系统变量与构建元数据",
  },
  observability: {
    label: "可观测性",
    short: "Observability",
    description: "Analytics、Speed Insights、请求追踪、日志与运行时诊断",
  },
};

export type CapabilityKind = "auto" | "manual";

export type Capability = {
  id: string;
  name: string;
  category: CapabilityCategory;
  kind: CapabilityKind;
  primitive: string;
  summary: string;
  expectation: string;
  targetNote: string;
  manualSteps?: string[];
};

export type Check = {
  name: string;
  required: boolean;
  ok: boolean;
  expected: string;
  actual: string;
};

export type ProbeStatus = "pass" | "diff" | "gap" | "skip" | "error";

export type ProbeOutcome = {
  status: Exclude<ProbeStatus, "error">;
  summary: string;
  checks: Check[];
  observations?: Record<string, unknown>;
};

export type ProbeResult = {
  id: string;
  status: ProbeStatus;
  summary: string;
  checks: Check[];
  observations?: Record<string, unknown>;
  durationMs: number;
  at: string;
  error?: string;
};

export type RuntimeIdentity = {
  app: string;
  platform: "vercel" | "other";
  environment: string;
  deploymentId: string | null;
  region: string | null;
  commit: string | null;
  branch: string | null;
  repo: string | null;
  productionUrl: string | null;
  deploymentUrl: string | null;
  host: string | null;
  protocol: string | null;
  country: string | null;
  requestId: string | null;
  node: string;
  nextRuntime: string | null;
  label: string | null;
  publicLabel: string | null;
  buildStamp: string | null;
  instrumentationLoadedAt: string | null;
  capturedAt: string;
};

export type ManualState = {
  verified: boolean;
  notes: string;
};

export type BaselineFile = {
  schemaVersion: string;
  app: string;
  capturedAt: string;
  identity: RuntimeIdentity;
  results: Record<string, ProbeResult>;
  manual?: Record<string, ManualState>;
};
