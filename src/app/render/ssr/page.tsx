import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "动态 SSR",
};

export default async function SsrPage() {
  const requestHeaders = await headers();
  const renderedAt = new Date().toISOString();
  const requestId =
    requestHeaders.get("x-cap-request-id") ??
    requestHeaders.get("x-vercel-id") ??
    requestHeaders.get("eo-request-id") ??
    "none";

  return (
    <main className="shell page-shell">
      <div className="page-hero">
        <p className="eyebrow">SERVER-SIDE RENDERING</p>
        <h1>
          每次请求，
          <span className="gradient-text">重新渲染</span>。
        </h1>
        <p>
          这一页读取请求头并写入当前时间。连续请求两次，时间戳必须不同；如果目标端错误缓存了它，就会出现租户或登录态串页。
        </p>
      </div>
      <div className="panel">
        <div className="panel-title">
          <h2>请求上下文</h2>
          <span>force-dynamic</span>
        </div>
        <div className="kv-list">
          <div className="kv-row">
            <span className="kv-key">rendered_at</span>
            <span className="kv-value" data-ssr-time={renderedAt}>
              {renderedAt}
            </span>
          </div>
          <div className="kv-row">
            <span className="kv-key">request_id</span>
            <span className="kv-value">{requestId}</span>
          </div>
          <div className="kv-row">
            <span className="kv-key">host</span>
            <span className="kv-value">{requestHeaders.get("host") ?? "unknown"}</span>
          </div>
          <div className="kv-row">
            <span className="kv-key">country</span>
            <span className="kv-value">
              {requestHeaders.get("x-vercel-ip-country") ??
                requestHeaders.get("cf-ipcountry") ??
                requestHeaders.get("eo-ip-country") ??
                "unknown"}
            </span>
          </div>
        </div>
      </div>
      <div className="sample-links">
        <Link className="button" href="/render/static">
          对比静态页
        </Link>
        <Link className="button" href="/console">
          运行 SSR 探针
        </Link>
      </div>
    </main>
  );
}
