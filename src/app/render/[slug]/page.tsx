import type { Metadata } from "next";
import Link from "next/link";

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ slug: "hello" }, { slug: "world" }];
}

export const metadata: Metadata = {
  title: "动态路由",
};

export default async function SlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <main className="shell page-shell">
      <div className="page-hero">
        <p className="eyebrow">DYNAMIC ROUTE</p>
        <h1>
          slug =
          <span className="gradient-text" data-slug={slug}>
            {slug}
          </span>
        </h1>
        <p>
          这个路由使用 generateStaticParams 预生成 hello 与 world，并设置
          dynamicParams=false。任何其他 slug 都应返回 404。
        </p>
      </div>
      <div className="panel">
        <div className="kv-list">
          <div className="kv-row">
            <span className="kv-key">route</span>
            <span className="kv-value">/render/[slug]</span>
          </div>
          <div className="kv-row">
            <span className="kv-key">slug</span>
            <span className="kv-value">{slug}</span>
          </div>
          <div className="kv-row">
            <span className="kv-key">dynamicParams</span>
            <span className="kv-value">false</span>
          </div>
        </div>
      </div>
      <div className="sample-links">
        <Link className="button" href="/render/hello">
          /render/hello
        </Link>
        <Link className="button" href="/render/world">
          /render/world
        </Link>
        <Link className="button" href="/render/unknown">
          触发 404
        </Link>
      </div>
    </main>
  );
}
