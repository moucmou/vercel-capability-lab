import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Catch-all 路由",
};

export default async function CatchAllPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const path = slug.join("/");

  return (
    <main className="shell page-shell">
      <div className="page-hero">
        <p className="eyebrow">CATCH-ALL SEGMENT</p>
        <h1>
          path =
          <span className="gradient-text" data-path={path}>
            {path}
          </span>
        </h1>
        <p>
          多层路径通常用于文档、代理和多租户资源。CDN 或网关如果截断路径，这里会缺少段。
        </p>
      </div>
      <div className="panel">
        <div className="kv-list">
          <div className="kv-row">
            <span className="kv-key">route</span>
            <span className="kv-value">/render/docs/[...slug]</span>
          </div>
          <div className="kv-row">
            <span className="kv-key">segments</span>
            <span className="kv-value">{slug.length}</span>
          </div>
          <div className="kv-row">
            <span className="kv-key">joined</span>
            <span className="kv-value">{path}</span>
          </div>
        </div>
      </div>
      <div className="sample-links">
        <Link className="button" href="/console">
          运行 Catch-all 探针
        </Link>
        <Link className="button" href="/render">
          返回渲染样例
        </Link>
      </div>
    </main>
  );
}
