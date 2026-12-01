import type {
  Check,
  ProbeOutcome,
  ProbeResult,
} from "@/lib/capability-types";
import { LAB_DEMO_SECRETS } from "@/lib/lab-constants";
import { hmacSha256Hex } from "@/lib/hash";

type Runner = () => Promise<ProbeOutcome>;

const PASS = "pass" as const;
const DIFF = "diff" as const;
const GAP = "gap" as const;
const SKIP = "skip" as const;

function clip(value: unknown, max = 180) {
  const text =
    typeof value === "string"
      ? value
      : (() => {
          try {
            return JSON.stringify(value);
          } catch {
            return String(value);
          }
        })();
  if (!text) return "(empty)";
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function check(
  name: string,
  ok: boolean,
  expected: string,
  actual: unknown,
  required = true,
): Check {
  return {
    name,
    ok,
    expected,
    actual: clip(actual),
    required,
  };
}

function judge(
  checks: Check[],
  summary: string,
  observations?: Record<string, unknown>,
  forceSkip?: string,
): ProbeOutcome {
  if (forceSkip) {
    return { status: SKIP, summary: forceSkip, checks, observations };
  }
  const requiredFailed = checks.some((item) => item.required && !item.ok);
  const optionalFailed = checks.some((item) => !item.required && !item.ok);
  return {
    status: requiredFailed ? GAP : optionalFailed ? DIFF : PASS,
    summary,
    checks,
    observations,
  };
}

function skipped(
  summary: string,
  observations?: Record<string, unknown>,
): ProbeOutcome {
  return { status: SKIP, summary, checks: [], observations };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function header(res: Response, name: string) {
  return res.headers.get(name) ?? "";
}

function contentType(res: Response) {
  return header(res, "content-type").toLowerCase();
}

function byteLength(text: string) {
  return new TextEncoder().encode(text).byteLength;
}

function finalPath(res: Response) {
  try {
    return new URL(res.url).pathname;
  } catch {
    return "";
  }
}

async function fetchText(path: string, init?: RequestInit) {
  const started = performance.now();
  const res = await fetch(path, { cache: "no-store", ...init });
  const text = await res.text();
  return { res, text, ms: Math.round(performance.now() - started) };
}

async function fetchJson<T = Record<string, unknown>>(
  path: string,
  init?: RequestInit,
): Promise<{ res: Response; text: string; json: T | null; ms: number }> {
  const started = performance.now();
  const res = await fetch(path, { cache: "no-store", ...init });
  const text = await res.text();
  let json: T | null = null;
  try {
    json = JSON.parse(text) as T;
  } catch {
    json = null;
  }
  return { res, text, json, ms: Math.round(performance.now() - started) };
}

function parseHtml(html: string) {
  return new DOMParser().parseFromString(html, "text/html");
}

function attr(
  doc: Document,
  selector: string,
  name: string,
): string | null {
  return doc.querySelector(selector)?.getAttribute(name) ?? null;
}

type StreamRead = {
  res: Response;
  text: string;
  chunks: number;
  firstChunkMs: number | null;
  totalMs: number;
};

async function readBodyStream(
  path: string,
  timeoutMs = 20000,
): Promise<StreamRead> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = performance.now();
  try {
    const res = await fetch(path, {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.body) {
      const text = await res.text();
      return {
        res,
        text,
        chunks: text ? 1 : 0,
        firstChunkMs: null,
        totalMs: performance.now() - started,
      };
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    let chunks = 0;
    let firstChunkMs: number | null = null;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks += 1;
        if (firstChunkMs === null) {
          firstChunkMs = Math.round(performance.now() - started);
        }
        text += decoder.decode(value, { stream: true });
      }
    }
    text += decoder.decode();
    return {
      res,
      text,
      chunks,
      firstChunkMs,
      totalMs: Math.round(performance.now() - started),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function callRevalidate(body: Record<string, unknown>) {
  return fetchJson("/api/revalidate", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${LAB_DEMO_SECRETS.revalidate}`,
    },
    body: JSON.stringify(body),
  });
}

async function storageProbe(path: string): Promise<ProbeOutcome> {
  const { res, json, text, ms } = await fetchJson<{
    status?: string;
    detail?: string;
    error?: string;
  }>(path);

  if (json?.status === "skipped") {
    return {
      status: SKIP,
      summary: `未配置：${json.detail ?? "缺少环境变量"}`,
      checks: [],
      observations: { http: res.status, response: json, ms },
    };
  }

  const ok = res.status === 200 && json?.status === "ok";
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("探针状态", json?.status === "ok", "ok", json?.status ?? "(none)"),
    check(
      "往返详情",
      Boolean(json?.detail),
      "有服务端返回的往返详情",
      json?.detail ?? "(none)",
      false,
    ),
  ];

  return {
    status: ok ? PASS : GAP,
    summary: ok
      ? (json?.detail ?? "服务端往返成功")
      : (json?.error ?? `探针失败：HTTP ${res.status}`),
    checks,
    observations: { http: res.status, response: json, body: text.slice(0, 400), ms },
  };
}

// ---------------------------------------------------------------------------
// Delivery
// ---------------------------------------------------------------------------

const deliveryStaticAsset: Runner = async () => {
  const res = await fetch("/lab-image.png", { cache: "no-store" });
  const bytes = (await res.arrayBuffer()).byteLength;
  const cc = header(res, "cache-control");
  const etag = header(res, "etag");
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check(
      "内容类型",
      contentType(res).startsWith("image/"),
      "image/*",
      contentType(res) || "(none)",
    ),
    check("正文大小", bytes > 100_000, "> 100KB", `${bytes}B`),
    check(
      "缓存策略",
      /max-age=\d+/.test(cc),
      "包含 max-age",
      cc || "(none)",
      false,
    ),
    check("ETag", Boolean(etag), "存在 ETag", etag || "(none)", false),
  ];
  return judge(checks, `静态图片 ${bytes} 字节；Cache-Control: ${cc || "缺失"}`, {
    bytes,
    cacheControl: cc,
    etag,
  });
};

const deliveryImmutableAsset: Runner = async () => {
  const { res: pageRes, text } = await fetchText("/render/static");
  const doc = parseHtml(text);
  const candidate =
    doc.querySelector('script[src*="/_next/static/"]')?.getAttribute("src") ??
    doc.querySelector('link[href*="/_next/static/"]')?.getAttribute("href");

  if (!candidate) {
    return skipped("页面中没有找到 /_next/static/ 构建资产", {
      pageStatus: pageRes.status,
    });
  }

  const url = new URL(candidate, location.origin);
  const res = await fetch(url, { cache: "no-store" });
  const cc = header(res, "cache-control");
  const checks = [
    check("资产状态", res.status === 200, "200", res.status),
    check(
      "immutable 缓存",
      /immutable/i.test(cc),
      "Cache-Control 包含 immutable",
      cc || "(none)",
      false,
    ),
    check(
      "一年 max-age",
      /max-age=31536000/.test(cc),
      "max-age=31536000",
      cc || "(none)",
      false,
    ),
  ];
  return judge(
    checks,
    `构建资产 ${url.pathname}；Cache-Control: ${cc || "缺失"}`,
    { url: url.pathname, cacheControl: cc },
  );
};

const deliveryEtag: Runner = async () => {
  const first = await fetch("/lab-image.png", { cache: "no-cache" });
  const etag = header(first, "etag");
  if (!etag) {
    return skipped("静态资产没有返回 ETag，无法验证 304 协商缓存", {
      status: first.status,
    });
  }
  const second = await fetch("/lab-image.png", {
    cache: "no-cache",
    headers: { "if-none-match": etag },
  });
  const checks = [
    check("ETag 存在", true, "存在", etag),
    check("304 命中", second.status === 304, "304", second.status),
  ];
  return judge(checks, `If-None-Match 返回 HTTP ${second.status}`, {
    etag,
    secondStatus: second.status,
  });
};

const deliveryRange: Runner = async () => {
  const res = await fetch("/lab-image.png", {
    cache: "no-store",
    headers: { range: "bytes=0-99" },
  });
  const bytes = (await res.arrayBuffer()).byteLength;
  const range = header(res, "content-range");
  const checks = [
    check(
      "可处理 Range",
      res.status === 206 || res.status === 200,
      "206（或退化 200）",
      res.status,
    ),
    check("分片状态", res.status === 206, "206", res.status, false),
    check("Content-Range", Boolean(range), "存在", range || "(none)", false),
    check("分片大小", res.status !== 206 || bytes <= 200, "<= 200B", `${bytes}B`, false),
  ];
  return judge(checks, `Range 请求返回 HTTP ${res.status}，正文 ${bytes} 字节`, {
    status: res.status,
    contentRange: range,
    bytes,
  });
};

const deliveryCompression: Runner = async () => {
  const { res, text } = await fetchText("/api/large-text");
  const encoding = header(res, "content-encoding");
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("正文长度", byteLength(text) >= 30_000, ">= 30KB", `${byteLength(text)}B`),
    check(
      "压缩编码",
      /^(br|gzip|zstd|deflate)$/i.test(encoding),
      "br / gzip / zstd",
      encoding || "(none)",
      false,
    ),
  ];
  return judge(checks, `32KB 文本的 Content-Encoding: ${encoding || "未压缩"}`, {
    encoding,
    bytes: byteLength(text),
  });
};

const deliveryProtocol: Runner = async () => {
  const nav = performance.getEntriesByType(
    "navigation",
  )[0] as PerformanceNavigationTiming | undefined;
  const protocol = nav?.nextHopProtocol ?? "";
  if (!protocol) {
    return skipped("浏览器未暴露 nextHopProtocol（可能是 Timing-Allow-Origin 限制）", {
      href: location.href,
    });
  }
  const checks = [
    check(
      "协议版本",
      /^h(2|3)/.test(protocol),
      "h2 或 h3",
      protocol,
      false,
    ),
  ];
  return judge(checks, `当前页面使用 ${protocol}`, { protocol });
};

const deliveryTls: Runner = async () => {
  const local =
    location.hostname === "localhost" || location.hostname === "127.0.0.1";
  if (local) {
    return skipped("localhost 不适用生产 HTTPS/HSTS 检查", {
      protocol: location.protocol,
    });
  }
  const health = await fetch("/api/health", { cache: "no-store" });
  const hsts = header(health, "strict-transport-security");
  const checks = [
    check(
      "HTTPS",
      location.protocol === "https:",
      "https:",
      location.protocol,
    ),
    check("HSTS", Boolean(hsts), "存在 Strict-Transport-Security", hsts || "(none)", false),
  ];
  return judge(checks, `页面协议 ${location.protocol}；HSTS: ${hsts || "未下发"}`, {
    protocol: location.protocol,
    hsts,
  });
};

const deliveryStaticPage: Runner = async () => {
  const first = await fetchText("/render/static");
  const second = await fetchText("/render/static");
  const stampA = attr(parseHtml(first.text), "[data-build-stamp]", "data-build-stamp");
  const stampB = attr(parseHtml(second.text), "[data-build-stamp]", "data-build-stamp");
  const cache = header(first.res, "x-vercel-cache");
  const nextCache = header(first.res, "x-nextjs-cache");
  const edgeCache = header(first.res, "eo-cache-status");
  const checks = [
    check("HTTP 状态", first.res.status === 200, "200", first.res.status),
    check("构建戳存在", Boolean(stampA), "存在", stampA ?? "(none)"),
    check("两次一致", stampA === stampB, "相同构建戳", `${stampA} / ${stampB}`),
    check(
      "CDN/缓存标记",
      Boolean(cache || nextCache || edgeCache),
      "存在缓存标记",
      cache || nextCache || edgeCache || "(none)",
      false,
    ),
  ];
  return judge(checks, `静态页面构建戳 ${stampA ?? "(missing)"}`, {
    stampA,
    stampB,
    xVercelCache: cache,
    xNextjsCache: nextCache,
    edgeCache,
  });
};

const deliveryNextHeaders: Runner = async () => {
  const { res, text } = await fetchText("/config-headers");
  const value = header(res, "x-cap-config-header");
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("自定义头", value === "next-config", "next-config", value || "(none)"),
    check("页面标记", text.includes("CAP_CONFIG_HEADERS"), "包含页面标记", text.includes("CAP_CONFIG_HEADERS")),
  ];
  return judge(checks, `next.config headers(): ${value || "未生效"}`, { value });
};

const deliveryNextRedirect: Runner = async () => {
  const res = await fetch("/redirect/source", {
    cache: "no-store",
    redirect: "follow",
  });
  const text = await res.text();
  const path = finalPath(res);
  const checks = [
    check("发生跳转", res.redirected, "跟随跳转", res.redirected),
    check("落点路径", path === "/redirect/target", "/redirect/target", path),
    check("落点 200", res.status === 200, "200", res.status),
    check("页面标记", text.includes("CAP_REDIRECT_TARGET"), "包含落点标记", text.includes("CAP_REDIRECT_TARGET")),
  ];
  return judge(checks, `最终路径 ${path}`, { redirected: res.redirected, path });
};

const deliveryNextRewrite: Runner = async () => {
  const { res, json, text } = await fetchJson<Record<string, unknown>>(
    "/rewrite/source",
  );
  const path = finalPath(res);
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("URL 不变", path === "/rewrite/source", "/rewrite/source", path),
    check(
      "重写标记",
      json?.rewriteTarget === true,
      "rewriteTarget=true",
      json?.rewriteTarget ?? "(none)",
    ),
  ];
  return judge(checks, `内部重写落点 ${path}`, {
    path,
    response: json ?? text.slice(0, 200),
  });
};

const deliveryVercelRedirect: Runner = async () => {
  const res = await fetch("/vercel-redirect", {
    cache: "no-store",
    redirect: "follow",
  });
  const text = await res.text();
  const path = finalPath(res);
  const checks = [
    check("发生跳转", res.redirected, "跟随跳转", res.redirected),
    check("落点路径", path === "/redirect/target", "/redirect/target", path),
    check("落点 200", res.status === 200, "200", res.status),
    check("页面标记", text.includes("CAP_REDIRECT_TARGET"), "包含落点标记", text.includes("CAP_REDIRECT_TARGET")),
  ];
  return judge(checks, `vercel.json 重定向最终路径 ${path}`, {
    redirected: res.redirected,
    path,
  });
};

const deliveryVercelHeaders: Runner = async () => {
  const res = await fetch("/api/echo", { cache: "no-store" });
  const value = header(res, "x-cap-vercel-header");
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("平台头", value === "vercel-json", "vercel-json", value || "(none)"),
  ];
  return judge(checks, `vercel.json headers: ${value || "未注入"}`, { value });
};

const deliveryImage: Runner = async () => {
  const { res: pageRes, text } = await fetchText("/render/image");
  const doc = parseHtml(text);
  const img =
    doc.querySelector("[data-cap-image] img") ??
    doc.querySelector("img[data-cap-image]") ??
    doc.querySelector("img");
  const src = img?.getAttribute("src") ?? null;
  const srcset = img?.getAttribute("srcset") ?? null;
  const candidates = (srcset ?? "")
    .split(",")
    .map((part) => part.trim().split(/\s+/)[0])
    .filter(Boolean);
  const candidate = candidates[0] ?? src;

  if (!candidate) {
    return judge(
      [check("图片元素", false, "存在 <img>", "未找到")],
      "页面没有渲染图片",
      { pageStatus: pageRes.status },
    );
  }

  const url = new URL(candidate, location.origin);
  const res = await fetch(url, { cache: "no-store" });
  const bytes = (await res.arrayBuffer()).byteLength;
  const direct = await fetch(
    "/_next/image?url=%2Flab-image.png&w=640&q=75",
    { cache: "no-store" },
  );
  const checks = [
    check("图片 URL", Boolean(candidate), "存在 src/srcset", candidate),
    check("优化图状态", res.status === 200, "200", res.status),
    check(
      "优化内容类型",
      contentType(res).startsWith("image/"),
      "image/*",
      contentType(res) || "(none)",
    ),
    check("优化图字节", bytes > 1000, "> 1000B", `${bytes}B`),
    check(
      "多宽度 srcset",
      candidates.length >= 2,
      ">= 2 个候选",
      candidates.length,
      false,
    ),
    check(
      "/_next/image 直接访问",
      direct.status === 200,
      "200",
      direct.status,
      false,
    ),
  ];
  return judge(
    checks,
    `实际优化 URL ${url.pathname}${url.search.slice(0, 80)}；${contentType(res) || "无类型"} ${bytes}B`,
    {
      src,
      srcset,
      candidate,
      status: res.status,
      contentType: contentType(res),
      bytes,
      directNextImageStatus: direct.status,
    },
  );
};

const deliveryOg: Runner = async () => {
  const res = await fetch("/api/og?title=Capability%20Lab", {
    cache: "no-store",
  });
  const bytes = new Uint8Array(await res.arrayBuffer());
  const magic =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47;
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check(
      "PNG 类型",
      contentType(res).includes("image/png"),
      "image/png",
      contentType(res) || "(none)",
    ),
    check("PNG 签名", magic, "89 50 4E 47", magic),
    check("图片字节", bytes.byteLength > 1000, "> 1000B", `${bytes.byteLength}B`),
  ];
  return judge(checks, `OG 图片 ${bytes.byteLength} 字节`, {
    status: res.status,
    contentType: contentType(res),
    bytes: bytes.byteLength,
  });
};

const deliveryMetadata: Runner = async () => {
  const { res, text } = await fetchText("/render/metadata");
  const doc = parseHtml(text);
  const ogTitle = doc
    .querySelector('meta[property="og:title"]')
    ?.getAttribute("content");
  const ogImage = doc
    .querySelector('meta[property="og:image"]')
    ?.getAttribute("content");
  const canonical = doc
    .querySelector('link[rel="canonical"]')
    ?.getAttribute("href");
  const twitter = doc
    .querySelector('meta[name="twitter:card"]')
    ?.getAttribute("content");
  let canonicalHost = "";
  try {
    canonicalHost = canonical ? new URL(canonical, location.href).host : "";
  } catch {
    canonicalHost = "";
  }
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("og:title", Boolean(ogTitle), "存在", ogTitle ?? "(none)"),
    check("og:image", Boolean(ogImage), "存在", ogImage ?? "(none)"),
    check("canonical", Boolean(canonical), "存在", canonical ?? "(none)"),
    check("twitter:card", Boolean(twitter), "存在", twitter ?? "(none)"),
    check(
      "canonical 主机",
      canonicalHost === location.host,
      location.host,
      canonicalHost || "(none)",
      false,
    ),
  ];
  return judge(checks, `OG 标题：${ogTitle ?? "(missing)"}`, {
    ogTitle,
    ogImage,
    canonical,
    canonicalHost,
    twitter,
  });
};

const deliveryMetadataRoutes: Runner = async () => {
  const [sitemap, robots, manifest] = await Promise.all([
    fetchText("/sitemap.xml"),
    fetchText("/robots.txt"),
    fetchJson<Record<string, unknown>>("/manifest.webmanifest"),
  ]);
  const checks = [
    check("sitemap 200", sitemap.res.status === 200, "200", sitemap.res.status),
    check(
      "sitemap XML",
      contentType(sitemap.res).includes("xml"),
      "XML",
      contentType(sitemap.res) || "(none)",
    ),
    check("sitemap 内容", sitemap.text.includes("<urlset"), "包含 <urlset>", sitemap.text.includes("<urlset")),
    check("robots 200", robots.res.status === 200, "200", robots.res.status),
    check(
      "robots sitemap",
      /sitemap:/i.test(robots.text),
      "包含 Sitemap:",
      /sitemap:/i.test(robots.text),
    ),
    check(
      "manifest 200",
      manifest.res.status === 200,
      "200",
      manifest.res.status,
    ),
    check(
      "manifest name",
      Boolean(manifest.json?.name),
      "存在 name",
      manifest.json?.name ?? "(none)",
    ),
  ];
  return judge(checks, "sitemap / robots / manifest 三项元数据路由", {
    sitemapStatus: sitemap.res.status,
    robotsStatus: robots.res.status,
    manifestName: manifest.json?.name ?? null,
  });
};

const deliveryNextScript: Runner = async () => {
  const win = window as typeof window & { __CAP_SCRIPT__?: boolean };
  let loaded = win.__CAP_SCRIPT__ === true;
  for (let attempt = 0; attempt < 4 && !loaded; attempt += 1) {
    await sleep(250);
    loaded = win.__CAP_SCRIPT__ === true;
  }
  const checks = [
    check("脚本执行", loaded, "window.__CAP_SCRIPT__ === true", loaded),
  ];
  return judge(checks, `next/script afterInteractive ${loaded ? "已执行" : "未执行"}`, {
    loaded,
  });
};

async function analyticsProbe(
  kind: "insights" | "speed-insights",
  globalName: "va" | "si",
): Promise<ProbeOutcome> {
  const scriptPath =
    kind === "insights"
      ? "/_vercel/insights/script.js"
      : "/_vercel/speed-insights/script.js";
  const res = await fetch(scriptPath, { cache: "no-store" });
  const tag = Boolean(
    document.querySelector(`script[src*="/_vercel/${kind}"]`),
  );
  const globalPresent =
    typeof (window as unknown as Record<string, unknown>)[globalName] !==
    "undefined";
  const injected = res.status === 200 || tag || globalPresent;

  if (!injected) {
    return skipped(
      `未检测到 ${kind} 注入。Vercel 项目可能未启用该功能；目标端也不会自动出现。`,
      { scriptStatus: res.status, tag, globalPresent },
    );
  }

  const checks = [
    check("已注入", injected, "脚本或全局对象存在", injected),
    check("脚本文本 200", res.status === 200, "200", res.status, false),
    check(
      "全局对象",
      globalPresent,
      `window.${globalName} 存在`,
      globalPresent,
      false,
    ),
  ];
  return judge(
    checks,
    `${kind} 已注入；脚本 HTTP ${res.status}`,
    { scriptStatus: res.status, tag, globalPresent },
  );
}

const deliveryAnalytics: Runner = () => analyticsProbe("insights", "va");
const deliverySpeedInsights: Runner = () =>
  analyticsProbe("speed-insights", "si");

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

const renderSsr: Runner = async () => {
  const first = await fetchText("/render/ssr");
  const second = await fetchText("/render/ssr");
  const a = attr(parseHtml(first.text), "[data-ssr-time]", "data-ssr-time");
  const b = attr(parseHtml(second.text), "[data-ssr-time]", "data-ssr-time");
  const cc = header(first.res, "cache-control");
  const checks = [
    check("HTTP 状态", first.res.status === 200, "200", first.res.status),
    check("SSR 时间戳", Boolean(a), "存在", a ?? "(none)"),
    check("两次不同", a !== b, "每次请求重新渲染", `${a} / ${b}`),
    check(
      "no-store",
      cc.includes("no-store"),
      "Cache-Control: no-store",
      cc || "(none)",
      false,
    ),
  ];
  return judge(checks, `SSR 渲染时间 ${a} → ${b}`, {
    first: a,
    second: b,
    cacheControl: cc,
  });
};

const renderIsr: Runner = async () => {
  const first = await fetchText("/render/isr");
  const second = await fetchText("/render/isr");
  const a = attr(parseHtml(first.text), "[data-isr-time]", "data-isr-time");
  const b = attr(parseHtml(second.text), "[data-isr-time]", "data-isr-time");
  const revalidate = await callRevalidate({ path: "/render/isr" });
  await sleep(250);
  const third = await fetchText("/render/isr");
  const c = attr(parseHtml(third.text), "[data-isr-time]", "data-isr-time");
  const cache = header(first.res, "x-vercel-cache");
  const nextCache = header(first.res, "x-nextjs-cache");
  const edgeCache = header(first.res, "eo-cache-status");
  const age = header(first.res, "age");
  const cacheControl = header(first.res, "cache-control");
  const checks = [
    check("HTTP 状态", first.res.status === 200, "200", first.res.status),
    check("ISR 时间戳", Boolean(a), "存在", a ?? "(none)"),
    check(
      "失效接口",
      revalidate.res.status === 200,
      "200",
      revalidate.res.status,
    ),
    check("失效后更新", c !== b, "第三次变化", `${b} → ${c}`),
    check(
      "缓存响应头",
      Boolean(cache || nextCache || edgeCache),
      "存在平台缓存标记",
      cache || nextCache || edgeCache || "(none)",
      false,
    ),
  ];
  return judge(
    checks,
    `ISR ${a} → ${b} → ${c}${edgeCache ? `（${edgeCache}${age ? `, age=${age}` : ""}）` : ""}`,
    {
      first: a,
      second: b,
      third: c,
      cacheHitWithinWindow: a === b,
      revalidateStatus: revalidate.res.status,
      xVercelCache: cache,
      xNextjsCache: nextCache,
      edgeCache,
      age,
      cacheControl,
    },
  );
};

const cacheUnstableCache: Runner = async () => {
  const token =
    typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `token-${Date.now()}-${Math.random()}`;
  const path = `/api/cache/time?token=${encodeURIComponent(token)}`;
  const first = await fetchJson<{ cachedAt?: string }>(path);
  const second = await fetchJson<{ cachedAt?: string }>(path);
  const revalidate = await callRevalidate({ tag: "cap-time" });
  const a = first.json?.cachedAt;
  const b = second.json?.cachedAt;
  let c = b;
  const series: Array<string | null | undefined> = [];
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await sleep(250);
    const next = await fetchJson<{ cachedAt?: string }>(path);
    const value = next.json?.cachedAt;
    series.push(value);
    if (value && value !== b) {
      c = value;
      break;
    }
  }
  const cacheHeader = header(first.res, "x-cap-cache");
  const checks = [
    check("首次读取", first.res.status === 200 && Boolean(a), "200 + cachedAt", a ?? "(none)"),
    check("缓存复用", a === b, "同一 token 两次相同", `${a} / ${b}`),
    check(
      "失效接口",
      revalidate.res.status === 200,
      "200",
      revalidate.res.status,
    ),
    check(
      "标签失效",
      c !== b,
      "失效后最终读取发生变化",
      `${b} → ${c}`,
    ),
    check(
      "缓存标记",
      cacheHeader === "unstable_cache",
      "x-cap-cache: unstable_cache",
      cacheHeader || "(none)",
      false,
    ),
  ];
  return judge(checks, `unstable_cache ${a} → ${b} → ${c}`, {
    token,
    first: a,
    second: b,
    third: c,
    series,
    revalidateStatus: revalidate.res.status,
  });
};

const renderStreamingPage: Runner = async () => {
  const stream = await readBodyStream("/render/streaming");
  const checks = [
    check("HTTP 状态", stream.res.status === 200, "200", stream.res.status),
    check("分块数", stream.chunks >= 2, ">= 2 块", stream.chunks),
    check(
      "完成标记",
      stream.text.includes("stream-done"),
      "包含 stream-done",
      stream.text.includes("stream-done"),
    ),
    check(
      "首块提前",
      (stream.firstChunkMs ?? Infinity) < 1500,
      "< 1500ms",
      `${stream.firstChunkMs}ms`,
      false,
    ),
  ];
  return judge(
    checks,
    `流式 SSR：${stream.chunks} 块，首块 ${stream.firstChunkMs}ms，总 ${stream.totalMs}ms`,
    {
      chunks: stream.chunks,
      firstChunkMs: stream.firstChunkMs,
      totalMs: stream.totalMs,
      contentType: contentType(stream.res),
    },
  );
};

const renderDynamicRoute: Runner = async () => {
  const { res, text } = await fetchText("/render/hello");
  const slug = attr(parseHtml(text), "[data-slug]", "data-slug");
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("slug 解析", slug === "hello", "hello", slug ?? "(none)"),
  ];
  return judge(checks, `动态路由 slug=${slug ?? "(missing)"}`, { slug });
};

const renderCatchAll: Runner = async () => {
  const { res, text } = await fetchText("/render/docs/a/b/c");
  const path = attr(parseHtml(text), "[data-path]", "data-path");
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("catch-all 路径", path === "a/b/c", "a/b/c", path ?? "(none)"),
  ];
  return judge(checks, `catch-all 解析为 ${path ?? "(missing)"}`, { path });
};

const renderNotFound: Runner = async () => {
  const { res, text } = await fetchText("/render/unknown");
  const checks = [
    check("HTTP 404", res.status === 404, "404", res.status),
    check(
      "自定义 404",
      text.includes("CAP_NOT_FOUND"),
      "包含应用 404 标记",
      text.includes("CAP_NOT_FOUND"),
    ),
  ];
  return judge(checks, `未知 slug 返回 HTTP ${res.status}`, {
    status: res.status,
  });
};

const renderErrorBoundary: Runner = async () => {
  const { res, text } = await fetchText("/render/throw");
  const shellMarker =
    text.includes("__next_error__") || /noindex/i.test(text);

  const iframe = document.createElement("iframe");
  iframe.src = `/render/throw?iframe=${Date.now()}`;
  iframe.title = "error boundary probe";
  iframe.setAttribute("aria-hidden", "true");
  Object.assign(iframe.style, {
    position: "fixed",
    width: "1px",
    height: "1px",
    opacity: "0",
    pointerEvents: "none",
    border: "0",
  });
  document.body.appendChild(iframe);

  let boundary = false;
  let boundaryText = "";
  let iframeReadable = false;
  try {
    for (let attempt = 0; attempt < 40 && !boundary; attempt += 1) {
      await sleep(250);
      const doc = iframe.contentDocument;
      if (!doc) continue;
      iframeReadable = true;
      boundaryText = doc.body?.innerText ?? "";
      boundary =
        Boolean(doc.querySelector("[data-error-boundary]")) ||
        boundaryText.includes("CAP_ERROR_BOUNDARY") ||
        text.includes("CAP_ERROR_BOUNDARY");
    }
  } catch {
    iframeReadable = false;
  } finally {
    iframe.remove();
  }

  const checks = [
    check("HTTP 500", res.status === 500, "500", res.status),
    check(
      "错误壳标记",
      shellMarker,
      "Next.js 错误壳或 noindex",
      shellMarker,
      false,
    ),
    check(
      "error.tsx 渲染",
      boundary,
      "iframe 水合后出现 CAP_ERROR_BOUNDARY",
      boundary ? "rendered" : boundaryText.slice(0, 120) || "(not observed)",
    ),
    check("iframe 可读", iframeReadable, "同源可读", iframeReadable, false),
  ];
  return judge(checks, `故意抛错返回 HTTP ${res.status}，错误边界${boundary ? "已渲染" : "未观测到"}`, {
    status: res.status,
    bytes: byteLength(text),
    shellMarker,
    iframeReadable,
    boundaryText: boundaryText.slice(0, 240),
  });
};

const renderDraftMode: Runner = async () => {
  const enable = await fetchJson(
    `/api/draft?enable=1&secret=${encodeURIComponent(LAB_DEMO_SECRETS.draft)}`,
  );
  const on = await fetchText("/render/draft");
  const onValue = attr(parseHtml(on.text), "[data-draft]", "data-draft");
  const disable = await fetchJson(
    `/api/draft?disable=1&secret=${encodeURIComponent(LAB_DEMO_SECRETS.draft)}`,
  );
  const off = await fetchText("/render/draft");
  const offValue = attr(parseHtml(off.text), "[data-draft]", "data-draft");
  const checks = [
    check("开启接口", enable.res.status === 200, "200", enable.res.status),
    check("草稿开启", onValue === "on", "on", onValue ?? "(none)"),
    check("关闭接口", disable.res.status === 200, "200", disable.res.status),
    check("草稿关闭", offValue === "off", "off", offValue ?? "(none)"),
  ];
  return judge(checks, `Draft Mode ${onValue} → ${offValue}`, {
    enableStatus: enable.res.status,
    disableStatus: disable.res.status,
  });
};

const renderServerAction: Runner = async () => {
  const page = await fetchText("/actions");
  const doc = parseHtml(page.text);
  const hidden = Array.from(doc.querySelectorAll("input[type=hidden]")).find(
    (input) => (input.getAttribute("name") ?? "").startsWith("$ACTION_ID_"),
  );
  const actionName = hidden?.getAttribute("name") ?? null;

  if (!actionName) {
    return skipped(
      "页面没有渲染渐进增强的 $ACTION_ID_ 隐藏字段，无法用原生表单验证 Server Action",
      { pageStatus: page.res.status },
    );
  }

  const form = new FormData();
  form.append(actionName, hidden?.getAttribute("value") ?? "");
  form.append("probe", "1");

  const res = await fetch("/actions", {
    method: "POST",
    body: form,
    credentials: "include",
    redirect: "follow",
  });
  const text = await res.text();
  const url = new URL(res.url);
  const checks = [
    check("POST 状态", res.status === 200, "200", res.status),
    check(
      "Action 跳转",
      url.searchParams.get("action") === "ok",
      "?action=ok",
      url.search.slice(0, 80) || "(none)",
    ),
    check(
      "Action 标记",
      text.includes("CAP_ACTION_OK"),
      "包含 CAP_ACTION_OK",
      text.includes("CAP_ACTION_OK"),
    ),
  ];
  return judge(checks, `Server Action 最终 URL ${url.pathname}${url.search}`, {
    actionName: actionName.slice(0, 24) + "…",
    finalUrl: res.url,
    status: res.status,
  });
};

const renderCookies: Runner = async () => {
  const post = await fetchJson<{
    attributes?: Record<string, unknown>;
  }>("/api/cookies", { method: "POST", credentials: "include" });
  const get = await fetchJson<{ cookies?: Record<string, string> }>(
    "/api/cookies",
    { credentials: "include" },
  );
  const cookies = get.json?.cookies ?? {};
  const docCookie = document.cookie;
  const checks = [
    check("写入接口", post.res.status === 200, "200", post.res.status),
    check(
      "HttpOnly 属性",
      post.json?.attributes?.httpOnly === true,
      "true",
      post.json?.attributes?.httpOnly ?? "(none)",
    ),
    check(
      "SameSite",
      String(post.json?.attributes?.sameSite ?? "").toLowerCase() === "lax",
      "lax",
      post.json?.attributes?.sameSite ?? "(none)",
      false,
    ),
    check(
      "HttpOnly 回读",
      Boolean(cookies.cap_http_only),
      "服务端可读",
      cookies.cap_http_only ?? "(none)",
    ),
    check(
      "普通 Cookie 回读",
      Boolean(cookies.cap_public),
      "服务端可读",
      cookies.cap_public ?? "(none)",
    ),
    check(
      "JS 可见普通 Cookie",
      docCookie.includes("cap_public="),
      "document.cookie 包含",
      docCookie.includes("cap_public="),
    ),
    check(
      "JS 不可见 HttpOnly",
      !docCookie.includes("cap_http_only="),
      "document.cookie 不包含",
      !docCookie.includes("cap_http_only="),
    ),
  ];
  return judge(checks, "Cookie 属性与 HttpOnly 隔离", {
    attributes: post.json?.attributes ?? null,
    cookieNames: Object.keys(cookies),
    documentCookie: docCookie.slice(0, 200),
  });
};

// ---------------------------------------------------------------------------
// Functions / platform
// ---------------------------------------------------------------------------

type Health = {
  status?: string;
  runtime?: string;
  node?: string;
  instanceId?: string;
  platform?: string;
  environment?: string;
  deploymentId?: string | null;
  region?: string | null;
  commit?: string | null;
  branch?: string | null;
  repo?: string | null;
  instrumentationLoadedAt?: string | null;
  label?: string | null;
  publicLabel?: string | null;
};

const functionsNodeRuntime: Runner = async () => {
  const { res, json } = await fetchJson<Health>("/api/health");
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("Node 运行时", json?.runtime === "nodejs", "nodejs", json?.runtime ?? "(none)"),
    check(
      "Node 版本",
      Boolean(json?.node?.startsWith("v")),
      "v*",
      json?.node ?? "(none)",
    ),
    check("实例标识", Boolean(json?.instanceId), "存在", json?.instanceId ?? "(none)"),
  ];
  return judge(checks, `Node ${json?.node ?? "?"} / ${json?.runtime ?? "?"}`, {
    node: json?.node,
    runtime: json?.runtime,
    instanceId: json?.instanceId,
  });
};

const functionsEnv: Runner = async () => {
  const { res, json, text } = await fetchJson<{
    label?: string | null;
    publicLabel?: string | null;
    nodeEnv?: string;
    buildStamp?: string | null;
    secrets?: Record<string, { present?: boolean }>;
    storage?: Record<string, boolean>;
  }>("/api/env");
  const secrets = json?.secrets ?? {};
  const leaked = Object.values(LAB_DEMO_SECRETS).some((secret) =>
    text.includes(secret),
  );
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("LAB_ENV_LABEL", Boolean(json?.label), "存在", json?.label ?? "(none)"),
    check(
      "NEXT_PUBLIC_LAB_ENV",
      Boolean(json?.publicLabel),
      "存在",
      json?.publicLabel ?? "(none)",
    ),
    check(
      "CRON_SECRET 可见",
      secrets.cron?.present === true,
      "服务端可见",
      secrets.cron?.present ?? false,
    ),
    check(
      "REVALIDATE_SECRET 可见",
      secrets.revalidate?.present === true,
      "服务端可见",
      secrets.revalidate?.present ?? false,
    ),
    check(
      "WEBHOOK_SECRET 可见",
      secrets.webhook?.present === true,
      "服务端可见",
      secrets.webhook?.present ?? false,
    ),
    check("不泄露 Secret 值", !leaked, "响应不含演示密钥", leaked),
  ];
  return judge(checks, `环境标签 ${json?.label ?? "?"} / ${json?.publicLabel ?? "?"}`, {
    label: json?.label,
    publicLabel: json?.publicLabel,
    nodeEnv: json?.nodeEnv,
    buildStamp: json?.buildStamp,
    storage: json?.storage,
  });
};

const functionsVercelMetadata: Runner = async () => {
  const { res, json } = await fetchJson<Health>("/api/health");
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("平台识别", json?.platform === "vercel", "vercel", json?.platform ?? "(none)"),
    check(
      "VERCEL_DEPLOYMENT_ID",
      Boolean(json?.deploymentId),
      "存在",
      json?.deploymentId ?? "(none)",
    ),
    check("VERCEL_REGION", Boolean(json?.region), "存在", json?.region ?? "(none)"),
    check(
      "VERCEL_ENV",
      Boolean(json?.environment),
      "production/preview/development",
      json?.environment ?? "(none)",
      false,
    ),
  ];
  return judge(
    checks,
    `平台 ${json?.platform ?? "?"} / 环境 ${json?.environment ?? "?"} / 区域 ${json?.region ?? "?"}`,
    {
      platform: json?.platform,
      environment: json?.environment,
      deploymentId: json?.deploymentId,
      region: json?.region,
      commit: json?.commit,
      branch: json?.branch,
      repo: json?.repo,
    },
  );
};

const functionsRequestHeaders: Runner = async () => {
  const { res, json } = await fetchJson<{
    headers?: Record<string, string>;
  }>("/api/headers");
  const headers = json?.headers ?? {};
  const ip =
    headers["x-forwarded-for"] ??
    headers["x-real-ip"] ??
    headers["eo-connecting-ip"] ??
    "";
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("Host", Boolean(headers.host), "存在", headers.host ?? "(none)"),
    check(
      "User-Agent",
      Boolean(headers["user-agent"]),
      "存在",
      headers["user-agent"]?.slice(0, 80) ?? "(none)",
    ),
    check("客户端 IP 链", Boolean(ip), "x-forwarded-for / x-real-ip", ip || "(none)"),
    check(
      "协议头",
      Boolean(headers["x-forwarded-proto"]),
      "x-forwarded-proto",
      headers["x-forwarded-proto"] ?? "(none)",
      false,
    ),
  ];
  return judge(checks, `Host ${headers.host ?? "?"} / IP ${ip || "?"}`, {
    headerNames: Object.keys(headers),
    ip,
  });
};

const functionsBodyJson: Runner = async () => {
  const { res, json } = await fetchJson<{
    received?: { hello?: string };
    bytes?: number;
  }>("/api/echo", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ hello: "world", at: new Date().toISOString() }),
  });
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check(
      "JSON 回显",
      json?.received?.hello === "world",
      "hello=world",
      json?.received?.hello ?? "(none)",
    ),
    check("请求字节数", (json?.bytes ?? 0) > 0, "> 0", json?.bytes ?? 0),
    check(
      "自定义响应头",
      header(res, "x-cap-response") === "echo",
      "x-cap-response: echo",
      header(res, "x-cap-response") || "(none)",
    ),
  ];
  return judge(checks, `JSON 请求 ${json?.bytes ?? "?"} 字节`, {
    bytes: json?.bytes,
  });
};

const functionsBodyForm: Runner = async () => {
  const { res, json } = await fetchJson<{
    received?: Record<string, string>;
  }>("/api/echo", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ a: "1", b: "two" }).toString(),
  });
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("字段 a", json?.received?.a === "1", "1", json?.received?.a ?? "(none)"),
    check("字段 b", json?.received?.b === "two", "two", json?.received?.b ?? "(none)"),
  ];
  return judge(checks, "表单请求体解析", { form: json?.received ?? null });
};

const functionsMultipart: Runner = async () => {
  const bytes = new Uint8Array(64 * 1024);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = index % 251;
  }
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: "application/octet-stream" }), "probe.bin");
  const { res, json } = await fetchJson<{
    size?: number;
    sha256?: string;
    name?: string;
  }>("/api/upload", { method: "POST", body: form });
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("文件大小", json?.size === bytes.length, String(bytes.length), json?.size ?? 0),
    check(
      "SHA-256",
      (json?.sha256 ?? "").length === 64,
      "64 位十六进制",
      (json?.sha256 ?? "").slice(0, 16) || "(none)",
    ),
  ];
  return judge(checks, `上传 ${json?.size ?? "?"} 字节，SHA-256 ${json?.sha256?.slice(0, 12) ?? "?"}…`, {
    size: json?.size,
    sha256: json?.sha256,
  });
};

const functionsBodyLimit: Runner = async () => {
  const bytes = new Uint8Array(5 * 1024 * 1024);
  bytes.fill(120);
  let res: Response | null = null;
  let networkError = "";
  try {
    res = await fetch("/api/body-limit", {
      method: "POST",
      headers: { "content-type": "application/octet-stream" },
      body: bytes,
      cache: "no-store",
    });
  } catch (error) {
    networkError = error instanceof Error ? error.message : String(error);
  }

  if (!res) {
    return judge(
      [
        check("平台拒绝方式", true, "413 或明确错误", `fetch failed: ${networkError}`),
        check("413", false, "413", networkError || "connection closed", false),
      ],
      `5MB 请求被连接层拒绝：${networkError || "unknown"}`,
      { networkError },
    );
  }

  const text = await res.text();
  const checks = [
    check(
      "平台响应",
      res.status === 413 || res.status === 200,
      "413 或 200",
      res.status,
    ),
    check("413 拒绝", res.status === 413, "413", res.status, false),
    check(
      "未静默截断",
      res.status !== 200 || text.includes("5242880"),
      "200 时正文长度应为 5MB",
      res.status === 200 ? text.slice(0, 120) : "n/a",
      false,
    ),
  ];
  return judge(checks, `5MB 请求返回 HTTP ${res.status}`, {
    status: res.status,
    body: text.slice(0, 200),
  });
};

const functionsLargeResponse: Runner = async () => {
  const { res, text } = await fetchText("/api/large-response?kb=1024");
  const bytes = byteLength(text);
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("正文 >= 1MB", bytes >= 1024 * 1024, ">= 1048576B", `${bytes}B`),
    check(
      "压缩编码",
      Boolean(header(res, "content-encoding")),
      "存在压缩",
      header(res, "content-encoding") || "(none)",
      false,
    ),
  ];
  return judge(checks, `1MB 响应实际读取 ${bytes} 字节`, {
    bytes,
    contentLength: header(res, "content-length"),
    encoding: header(res, "content-encoding"),
  });
};

const functionsMaxDuration: Runner = async () => {
  const started = performance.now();
  const { res, json, text } = await fetchJson<{ sleptMs?: number }>(
    "/api/slow?ms=2500",
  );
  const elapsed = Math.round(performance.now() - started);
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("实际耗时", elapsed >= 2200, ">= 2200ms", `${elapsed}ms`),
    check(
      "服务端睡眠",
      (json?.sleptMs ?? 0) >= 2500,
      ">= 2500ms",
      json?.sleptMs ?? text.slice(0, 80),
      false,
    ),
    check(
      "maxDuration 标记",
      header(res, "x-cap-max-duration") === "10",
      "x-cap-max-duration: 10",
      header(res, "x-cap-max-duration") || "(none)",
      false,
    ),
  ];
  return judge(checks, `2.5 秒接口耗时 ${elapsed}ms`, {
    elapsed,
    sleptMs: json?.sleptMs,
  });
};

const functionsBackgroundAfter: Runner = async () => {
  const create = await fetchJson<{
    scheduled?: boolean;
    id?: string;
    instanceId?: string;
  }>("/api/after", { method: "POST" });
  const id = create.json?.id;
  const createdInstance = create.json?.instanceId ?? null;
  const checks: Check[] = [
    check("HTTP 状态", create.res.status === 202, "202", create.res.status),
    check("任务 ID", Boolean(id), "存在", id ?? "(none)"),
    check(
      "调度标记",
      header(create.res, "x-cap-after") === "scheduled",
      "x-cap-after: scheduled",
      header(create.res, "x-cap-after") || "(none)",
      false,
    ),
  ];

  let completed = false;
  let lastStatus: unknown = null;
  let statusInstance: string | null = null;
  if (id) {
    for (let attempt = 0; attempt < 24 && !completed; attempt += 1) {
      await sleep(250);
      const status = await fetchJson<{
        completedAt?: string;
        instanceId?: string;
      }>(`/api/after/status?id=${encodeURIComponent(id)}`);
      lastStatus = status.json;
      statusInstance = status.json?.instanceId ?? statusInstance;
      if (status.json?.completedAt) completed = true;
    }
  }

  const sameInstance = Boolean(
    createdInstance && statusInstance && createdInstance === statusInstance,
  );

  checks.push(
    check(
      "状态实例",
      sameInstance,
      "轮询命中同一实例",
      sameInstance
        ? "same"
        : `${createdInstance ?? "?"} → ${statusInstance ?? "?"}`,
      false,
    ),
    check(
      "after 回调完成",
      completed,
      "轮询到 completedAt",
      completed ? "completed" : lastStatus,
      false,
    ),
  );

  const summary = completed
    ? "响应先返回，after 回调随后完成"
    : sameInstance
      ? "已调度，但 6 秒内未观察到 after 回调完成"
      : "已调度；状态查询命中另一实例，进程内状态不共享（部署在多实例上属预期）";

  return judge(checks, summary, {
    id,
    completed,
    createdInstance,
    statusInstance,
    sameInstance,
    lastStatus,
  });
};

const functionsStreamApi: Runner = async () => {
  const stream = await readBodyStream("/api/stream");
  const checks = [
    check("HTTP 状态", stream.res.status === 200, "200", stream.res.status),
    check("分块数", stream.chunks >= 4, ">= 4 块", stream.chunks),
    check(
      "最后分块",
      stream.text.includes("chunk-4"),
      "包含 chunk-4",
      stream.text.includes("chunk-4"),
    ),
    check(
      "流式响应头",
      header(stream.res, "x-cap-stream") === "1",
      "x-cap-stream: 1",
      header(stream.res, "x-cap-stream") || "(none)",
      false,
    ),
  ];
  return judge(
    checks,
    `ReadableStream ${stream.chunks} 块，首块 ${stream.firstChunkMs}ms，总 ${stream.totalMs}ms`,
    {
      chunks: stream.chunks,
      firstChunkMs: stream.firstChunkMs,
      totalMs: stream.totalMs,
    },
  );
};

const functionsSse: Runner = async () => {
  const stream = await readBodyStream("/api/sse");
  const ticks = (stream.text.match(/event: tick/g) ?? []).length;
  const checks = [
    check("HTTP 状态", stream.res.status === 200, "200", stream.res.status),
    check("SSE 内容类型", contentType(stream.res).includes("text/event-stream"), "text/event-stream", contentType(stream.res) || "(none)"),
    check("tick 数量", ticks >= 4, ">= 4", ticks),
    check("done 事件", stream.text.includes("event: done"), "包含 done", stream.text.includes("event: done")),
  ];
  return judge(checks, `SSE ${ticks} 个 tick，${stream.totalMs}ms`, {
    ticks,
    chunks: stream.chunks,
    totalMs: stream.totalMs,
  });
};

const functionsCors: Runner = async () => {
  const preflight = await fetch("/api/cors", {
    method: "OPTIONS",
    headers: {
      origin: "https://example.com",
      "access-control-request-method": "GET",
    },
    cache: "no-store",
  });
  const allowOrigin = header(preflight, "access-control-allow-origin");
  const allowMethods = header(preflight, "access-control-allow-methods");
  const get = await fetch("/api/cors", {
    headers: { origin: "https://example.com" },
    cache: "no-store",
  });
  const getOrigin = header(get, "access-control-allow-origin");
  const checks = [
    check(
      "预检状态",
      preflight.status === 204 || preflight.status === 200,
      "204/200",
      preflight.status,
    ),
    check(
      "ACAO",
      allowOrigin === "*" || allowOrigin === "https://example.com",
      "* 或请求 Origin",
      allowOrigin || "(none)",
    ),
    check(
      "ACAM",
      allowMethods.toUpperCase().includes("GET"),
      "包含 GET",
      allowMethods || "(none)",
    ),
    check(
      "GET ACAO",
      getOrigin === "*" || getOrigin === "https://example.com",
      "* 或请求 Origin",
      getOrigin || "(none)",
    ),
  ];
  return judge(checks, "CORS 预检与 GET", {
    preflightStatus: preflight.status,
    allowOrigin,
    allowMethods,
    getOrigin,
  });
};

const functionsWebhook: Runner = async () => {
  const body = JSON.stringify({
    event: "capability.probe",
    at: new Date().toISOString(),
  });
  const signature = await hmacSha256Hex(LAB_DEMO_SECRETS.webhook, body);
  const good = await fetchJson<{ verified?: boolean }>("/api/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-cap-signature": signature,
    },
    body,
  });
  const bad = await fetchJson<{ verified?: boolean }>("/api/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-cap-signature": "deadbeef",
    },
    body,
  });
  const checks = [
    check("正确签名 200", good.res.status === 200, "200", good.res.status),
    check("签名校验通过", good.json?.verified === true, "true", good.json?.verified ?? "(none)"),
    check("错误签名 401", bad.res.status === 401, "401", bad.res.status),
    check("错误签名拒绝", bad.json?.verified !== true, "false/缺失", bad.json?.verified ?? "(missing)"),
  ];
  return judge(checks, "Webhook 原始体 HMAC 校验", {
    goodStatus: good.res.status,
    badStatus: bad.res.status,
  });
};

const functionsStatusCode: Runner = async () => {
  const { res, json } = await fetchJson<{ code?: number }>(
    "/api/status?code=418",
  );
  const checks = [
    check("HTTP 418", res.status === 418, "418", res.status),
    check("JSON code", json?.code === 418, "418", json?.code ?? "(none)"),
  ];
  return judge(checks, `自定义状态码 ${res.status}`, { status: res.status });
};

const functionsError500: Runner = async () => {
  const { res, json } = await fetchJson<{ error?: string }>("/api/error");
  const checks = [
    check("HTTP 500", res.status === 500, "500", res.status),
    check(
      "错误结构",
      json?.error === "INTENTIONAL_500",
      "INTENTIONAL_500",
      json?.error ?? "(none)",
    ),
  ];
  return judge(checks, `故意 500 返回 ${res.status}`, { status: res.status });
};

const functionsCronAuth: Runner = async () => {
  const unauthorized = await fetchJson("/api/cron/heartbeat");
  const authorized = await fetchJson("/api/cron/heartbeat", {
    headers: { authorization: `Bearer ${LAB_DEMO_SECRETS.cron}` },
  });
  const checks = [
    check("无密钥 401", unauthorized.res.status === 401, "401", unauthorized.res.status),
    check("Bearer 200", authorized.res.status === 200, "200", authorized.res.status),
    check(
      "执行记录",
      authorized.json?.ok === true,
      "ok=true",
      authorized.json?.ok ?? "(none)",
    ),
  ];
  return judge(checks, "Cron Bearer 鉴权", {
    unauthorizedStatus: unauthorized.res.status,
    authorizedStatus: authorized.res.status,
  });
};

const functionsInstrumentation: Runner = async () => {
  const { res, json } = await fetchJson<Health>("/api/health");
  const loadedAt = json?.instrumentationLoadedAt ?? null;
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("register() 执行", Boolean(loadedAt), "存在启动时间", loadedAt ?? "(none)"),
  ];
  return judge(checks, `Instrumentation 启动于 ${loadedAt ?? "(missing)"}`, {
    loadedAt,
  });
};

// ---------------------------------------------------------------------------
// Security
// ---------------------------------------------------------------------------

const securityHeaders: Runner = async () => {
  const res = await fetch("/api/health", { cache: "no-store" });
  const nosniff = header(res, "x-content-type-options");
  const referrer = header(res, "referrer-policy");
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("X-Content-Type-Options", nosniff === "nosniff", "nosniff", nosniff || "(none)"),
    check(
      "Referrer-Policy",
      Boolean(referrer),
      "存在",
      referrer || "(none)",
      false,
    ),
  ];
  return judge(checks, `安全头 nosniff=${nosniff || "缺失"}`, {
    nosniff,
    referrer,
  });
};

async function logout() {
  return fetchJson("/api/auth/logout", { method: "POST", credentials: "include" });
}

const securitySessionCookie: Runner = async () => {
  await logout();
  const guest = await fetchText("/protected");
  const guestPath = finalPath(guest.res);
  const login = await fetchJson("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      email: "demo@capability.test",
      password: "cap-lab",
    }),
  });
  const authed = await fetchText("/protected");
  await logout();
  const after = await fetchText("/protected");
  const afterPath = finalPath(after.res);
  const checks = [
    check("未登录跳转", guest.res.redirected && guestPath === "/login", "/login", guestPath),
    check("登录接口", login.res.status === 200, "200", login.res.status),
    check("登录后 200", authed.res.status === 200, "200", authed.res.status),
    check(
      "受保护内容",
      authed.text.includes("CAP_PROTECTED"),
      "包含 CAP_PROTECTED",
      authed.text.includes("CAP_PROTECTED"),
    ),
    check("登出后跳转", after.res.redirected && afterPath === "/login", "/login", afterPath),
  ];
  return judge(checks, `会话流程 guest=${guestPath} authed=/protected after=${afterPath}`, {
    guestPath,
    loginStatus: login.res.status,
    authedStatus: authed.res.status,
    afterPath,
  });
};

// ---------------------------------------------------------------------------
// Edge / Proxy
// ---------------------------------------------------------------------------

type EchoJson = {
  proxy?: Record<string, string | null>;
  proxyRewrite?: string;
  rewritten?: string;
  tenant?: string | null;
  variant?: string | null;
};

const edgeProxyHeaders: Runner = async () => {
  const { res, json } = await fetchJson<EchoJson>("/api/echo");
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check(
      "Proxy 命中",
      header(res, "x-cap-proxy") === "hit",
      "x-cap-proxy: hit",
      header(res, "x-cap-proxy") || "(none)",
    ),
    check(
      "请求 ID",
      Boolean(header(res, "x-cap-request-id")),
      "存在",
      header(res, "x-cap-request-id") || "(none)",
    ),
    check(
      "A/B 变体",
      ["a", "b"].includes(header(res, "x-cap-variant")),
      "a 或 b",
      header(res, "x-cap-variant") || "(none)",
    ),
  ];
  return judge(checks, "Proxy 注入请求头", {
    proxy: json?.proxy ?? null,
  });
};

const edgeProxyRedirect: Runner = async () => {
  const res = await fetch("/proxy-redirect", {
    cache: "no-store",
    redirect: "follow",
  });
  const text = await res.text();
  const path = finalPath(res);
  const checks = [
    check("发生跳转", res.redirected, "跟随跳转", res.redirected),
    check("落点路径", path === "/redirect/target", "/redirect/target", path),
    check("落点 200", res.status === 200, "200", res.status),
    check("页面标记", text.includes("CAP_REDIRECT_TARGET"), "包含落点标记", text.includes("CAP_REDIRECT_TARGET")),
  ];
  return judge(checks, `Proxy 重定向最终路径 ${path}`, {
    redirected: res.redirected,
    path,
  });
};

const edgeProxyRewrite: Runner = async () => {
  const { res, json } = await fetchJson<{
    proxyRewriteTarget?: boolean;
    path?: string;
  }>("/proxy-rewrite");
  const path = finalPath(res);
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("URL 不变", path === "/proxy-rewrite", "/proxy-rewrite", path),
    check(
      "重写标记",
      json?.proxyRewriteTarget === true,
      "proxyRewriteTarget=true",
      json?.proxyRewriteTarget ?? "(none)",
    ),
    check(
      "重写响应头",
      header(res, "x-cap-rewrite-target") === "proxy",
      "x-cap-rewrite-target: proxy",
      header(res, "x-cap-rewrite-target") || "(none)",
      false,
    ),
  ];
  return judge(checks, `Proxy 重写落点 ${path}`, {
    path,
    response: json,
  });
};

const edgeProxyAuthGate: Runner = async () => {
  await logout();
  const res = await fetch("/protected", {
    cache: "no-store",
    redirect: "follow",
  });
  const text = await res.text();
  const path = finalPath(res);
  const checks = [
    check("发生跳转", res.redirected, "跟随跳转", res.redirected),
    check("落点 /login", path === "/login", "/login", path),
    check(
      "登录页标记",
      text.includes("CAP_LOGIN"),
      "包含 CAP_LOGIN",
      text.includes("CAP_LOGIN"),
    ),
    check(
      "未泄露受保护内容",
      !text.includes("CAP_PROTECTED"),
      "不包含 CAP_PROTECTED",
      !text.includes("CAP_PROTECTED"),
    ),
  ];
  return judge(checks, `未登录访问 /protected → ${path}`, {
    redirected: res.redirected,
    path,
  });
};

const edgeProxyMatcher: Runner = async () => {
  const { res, json } = await fetchJson<{ noProxy?: boolean }>(
    "/api/no-proxy",
  );
  const proxyHeader = header(res, "x-cap-proxy");
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("无 Proxy 头", !proxyHeader, "(none)", proxyHeader || "(none)"),
    check("路由标记", json?.noProxy === true, "noProxy=true", json?.noProxy ?? "(none)"),
  ];
  return judge(checks, "Proxy matcher 排除 /api/no-proxy", {
    proxyHeader: proxyHeader || null,
  });
};

const edgeGeoHeaders: Runner = async () => {
  const { res, json } = await fetchJson<{
    headers?: Record<string, string>;
  }>("/api/headers");
  const headers = json?.headers ?? {};
  const eoIp = headers["eo-connecting-ip"] ?? "";
  const ip =
    headers["x-forwarded-for"] ??
    headers["x-real-ip"] ??
    eoIp ??
    headers["clientip"] ??
    "";
  const country = headers["x-vercel-ip-country"] ?? "";
  const city = headers["x-vercel-ip-city"] ?? "";
  const edgeGeo = headers["eo-connecting-geo"] ?? "";
  const geoJson = headers["geo"] ?? "";
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("真实 IP", Boolean(ip), "IP 链存在", ip || "(none)"),
    check(
      "平台地理头",
      Boolean(country || edgeGeo || geoJson),
      "Vercel 或 EdgeOne 地理头",
      country || edgeGeo || geoJson || "(none)",
    ),
    check(
      "Vercel 国家头",
      Boolean(country),
      "x-vercel-ip-country",
      country || "(none)",
      false,
    ),
    check("Vercel 城市头", Boolean(city), "x-vercel-ip-city", city || "(none)", false),
  ];
  return judge(checks, `IP ${ip || "?"} / country ${country || edgeGeo || geoJson || "?"}`, {
    ip,
    country,
    city,
    eoIp,
    edgeGeo,
    geoJson,
    geoHeaders: Object.fromEntries(
      Object.entries(headers).filter(
        ([key]) =>
          key.includes("country") ||
          key.includes("ip") ||
          key.includes("geo") ||
          key === "clientip",
      ),
    ),
  });
};

const edgeRequestTracing: Runner = async () => {
  const { res, json } = await fetchJson<{
    headers?: Record<string, string>;
  }>("/api/headers");
  const headers = json?.headers ?? {};
  const candidates = [
    "x-vercel-id",
    "eo-log-uuid",
    "x-cube-request-id",
    "x-scf-request-id",
    "eo-request-id",
    "x-request-id",
    "traceparent",
    "x-amz-cf-id",
  ];
  const present = candidates.filter((name) => Boolean(headers[name]));
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("存在追踪头", present.length > 0, candidates.join(" / "), present.join(", ") || "(none)"),
    check(
      "Vercel 追踪头",
      Boolean(headers["x-vercel-id"]),
      "x-vercel-id",
      headers["x-vercel-id"] || "(none)",
      false,
    ),
  ];
  return judge(checks, `追踪头：${present.join(", ") || "无"}`, {
    present,
    values: Object.fromEntries(present.map((name) => [name, headers[name]])),
  });
};

const edgeEdgeRuntime: Runner = async () => {
  const { res, json } = await fetchJson<{
    runtime?: string;
    region?: string | null;
    country?: string | null;
  }>("/api/edge");
  const runtime = json?.runtime ?? "";
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check("Edge 运行时", runtime.includes("edge"), "包含 edge", runtime || "(none)"),
    check("区域", Boolean(json?.region), "存在", json?.region ?? "(none)", false),
    check("国家", Boolean(json?.country), "存在", json?.country ?? "(none)", false),
  ];
  return judge(checks, `Edge 路由运行时 ${runtime || "?"}`, {
    runtime,
    region: json?.region,
    country: json?.country,
  });
};

const edgeAbVariant: Runner = async () => {
  const first = await fetchJson<EchoJson>("/api/echo");
  const second = await fetchJson<EchoJson>("/api/echo");
  const a = header(first.res, "x-cap-variant");
  const b = header(second.res, "x-cap-variant");
  const docCookie = document.cookie;
  const checks = [
    check("首次变体", ["a", "b"].includes(a), "a 或 b", a || "(none)"),
    check("二次变体", ["a", "b"].includes(b), "a 或 b", b || "(none)"),
    check("变体稳定", a === b, "两次相同", `${a} / ${b}`),
    check(
      "变体 Cookie",
      docCookie.includes("cap_variant="),
      "document.cookie 包含 cap_variant",
      docCookie.includes("cap_variant="),
      false,
    ),
  ];
  return judge(checks, `A/B 变体 ${a} / ${b}`, {
    first: a,
    second: b,
  });
};

const edgeTenant: Runner = async () => {
  const first = await fetchJson<EchoJson>("/api/echo?tenant=globex");
  const second = await fetchJson<EchoJson>("/api/echo?tenant=initech");
  const a = header(first.res, "x-cap-tenant");
  const b = header(second.res, "x-cap-tenant");
  const checks = [
    check("首次租户", a === "globex", "globex", a || "(none)"),
    check("二次租户", b === "initech", "initech", b || "(none)"),
    check("租户切换", a !== b, "两次不同", `${a} / ${b}`),
  ];
  return judge(checks, `租户解析 ${a} → ${b}`, {
    first: a,
    second: b,
  });
};

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

const dataBlob: Runner = () => storageProbe("/api/probe/blob");
const dataKv: Runner = () => storageProbe("/api/probe/kv");
const dataEdgeConfig: Runner = () => storageProbe("/api/probe/edge-config");
const dataPostgres: Runner = () => storageProbe("/api/probe/postgres");
const dataAiGateway: Runner = () => storageProbe("/api/probe/ai");

const dataFlags: Runner = async () => {
  const { res, json } = await fetchJson<{
    variant?: string;
    flags?: Record<string, boolean>;
  }>("/api/flags");
  const flags = json?.flags ?? {};
  const checks = [
    check("HTTP 状态", res.status === 200, "200", res.status),
    check(
      "三个 Flag",
      "newDashboard" in flags && "checkoutV2" in flags && "aiSummary" in flags,
      "newDashboard / checkoutV2 / aiSummary",
      Object.keys(flags).join(", ") || "(none)",
    ),
    check("变体", ["a", "b"].includes(json?.variant ?? ""), "a 或 b", json?.variant ?? "(none)"),
  ];
  return judge(checks, `Flags 求值 ${JSON.stringify(flags)}`, {
    flags,
    variant: json?.variant,
  });
};

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

export const RUNNERS: Record<string, Runner> = {
  "delivery.static-asset": deliveryStaticAsset,
  "delivery.immutable-asset": deliveryImmutableAsset,
  "delivery.etag-304": deliveryEtag,
  "delivery.range-request": deliveryRange,
  "delivery.compression": deliveryCompression,
  "delivery.http-protocol": deliveryProtocol,
  "delivery.tls": deliveryTls,
  "delivery.static-page": deliveryStaticPage,
  "delivery.next-headers": deliveryNextHeaders,
  "delivery.next-redirect": deliveryNextRedirect,
  "delivery.next-rewrite": deliveryNextRewrite,
  "delivery.vercel-redirect": deliveryVercelRedirect,
  "delivery.vercel-headers": deliveryVercelHeaders,
  "delivery.image": deliveryImage,
  "delivery.og": deliveryOg,
  "delivery.metadata": deliveryMetadata,
  "delivery.metadata-routes": deliveryMetadataRoutes,
  "delivery.next-script": deliveryNextScript,
  "delivery.analytics": deliveryAnalytics,
  "delivery.speed-insights": deliverySpeedInsights,

  "render.ssr": renderSsr,
  "render.isr": renderIsr,
  "cache.unstable-cache": cacheUnstableCache,
  "render.streaming-page": renderStreamingPage,
  "render.dynamic-route": renderDynamicRoute,
  "render.catch-all": renderCatchAll,
  "render.not-found": renderNotFound,
  "render.error-boundary": renderErrorBoundary,
  "render.draft-mode": renderDraftMode,
  "render.server-action": renderServerAction,
  "render.cookies": renderCookies,

  "functions.node-runtime": functionsNodeRuntime,
  "functions.env-vars": functionsEnv,
  "functions.vercel-metadata": functionsVercelMetadata,
  "functions.request-headers": functionsRequestHeaders,
  "functions.body-json": functionsBodyJson,
  "functions.body-form": functionsBodyForm,
  "functions.multipart": functionsMultipart,
  "functions.body-limit": functionsBodyLimit,
  "functions.large-response": functionsLargeResponse,
  "functions.max-duration": functionsMaxDuration,
  "functions.background-after": functionsBackgroundAfter,
  "functions.stream-api": functionsStreamApi,
  "functions.sse": functionsSse,
  "functions.cors": functionsCors,
  "functions.webhook-hmac": functionsWebhook,
  "functions.status-code": functionsStatusCode,
  "functions.error-500": functionsError500,
  "functions.cron-auth": functionsCronAuth,
  "functions.instrumentation": functionsInstrumentation,

  "security.headers": securityHeaders,
  "security.session-cookie": securitySessionCookie,

  "edge.proxy-headers": edgeProxyHeaders,
  "edge.proxy-redirect": edgeProxyRedirect,
  "edge.proxy-rewrite": edgeProxyRewrite,
  "edge.proxy-auth-gate": edgeProxyAuthGate,
  "edge.proxy-matcher": edgeProxyMatcher,
  "edge.geo-headers": edgeGeoHeaders,
  "edge.request-tracing": edgeRequestTracing,
  "edge.edge-runtime": edgeEdgeRuntime,
  "edge.ab-variant": edgeAbVariant,
  "edge.tenant-resolution": edgeTenant,

  "data.blob": dataBlob,
  "data.kv": dataKv,
  "data.edge-config": dataEdgeConfig,
  "data.postgres": dataPostgres,
  "data.ai-gateway": dataAiGateway,
  "data.flags": dataFlags,
};

export async function runProbe(id: string): Promise<ProbeResult> {
  const runner = RUNNERS[id];
  const at = new Date().toISOString();
  const started = performance.now();

  if (!runner) {
    return {
      id,
      status: "error",
      summary: "没有为该能力注册探针",
      checks: [],
      durationMs: 0,
      at,
      error: `No runner registered for ${id}`,
    };
  }

  try {
    const outcome = await runner();
    return {
      id,
      ...outcome,
      durationMs: Math.round(performance.now() - started),
      at,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      id,
      status: "error",
      summary: `探针异常：${message}`,
      checks: [],
      durationMs: Math.round(performance.now() - started),
      at,
      error: message,
    };
  }
}
