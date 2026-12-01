import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "自定义响应头",
};

export default function ConfigHeadersPage() {
  return (
    <main className="shell page-shell">
      <div className="page-hero">
        <p className="eyebrow">NEXT.CONFIG HEADERS</p>
        <h1>
          <span className="marker">CAP_CONFIG_HEADERS</span>
        </h1>
        <p>
          next.config.ts 给这个路径注入 x-cap-config-header: next-config。平台级的 vercel.json
          头则注入到 /api/echo，两者分开验证，避免混为一谈。
        </p>
      </div>
      <div className="sample-links">
        <Link className="button" href="/api/echo">
          查看 vercel.json 头
        </Link>
        <Link className="button" href="/console">
          运行响应头探针
        </Link>
      </div>
    </main>
  );
}
