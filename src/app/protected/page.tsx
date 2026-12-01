import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "受保护页面",
};

export default async function ProtectedPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login?next=/protected");
  }

  return (
    <main className="shell page-shell">
      <div className="page-hero">
        <p className="eyebrow">PROXY AUTH GATE</p>
        <h1>
          <span className="marker">CAP_PROTECTED</span>
        </h1>
        <p>
          这一段只有在 Proxy 校验签名 Cookie 通过后才会渲染。未登录请求应在进入页面之前被 307 到
          /login。
        </p>
      </div>
      <div className="panel">
        <div className="panel-title">
          <h2>会话信息</h2>
          <span>server component</span>
        </div>
        <div className="kv-list">
          <div className="kv-row">
            <span className="kv-key">email</span>
            <span className="kv-value">{session.email}</span>
          </div>
          <div className="kv-row">
            <span className="kv-key">name</span>
            <span className="kv-value">{session.name}</span>
          </div>
          <div className="kv-row">
            <span className="kv-key">expires</span>
            <span className="kv-value">
              {new Date(session.exp * 1000).toISOString()}
            </span>
          </div>
        </div>
      </div>
      <div className="sample-links">
        <Link className="button" href="/console">
          运行会话探针
        </Link>
        <Link className="button" href="/">
          返回总览
        </Link>
      </div>
    </main>
  );
}
