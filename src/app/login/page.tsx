import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/login-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "登录",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const next =
    typeof params.next === "string" && params.next.startsWith("/")
      ? params.next
      : "/protected";

  return (
    <main className="shell page-shell">
      <div className="page-hero">
        <p className="eyebrow">SIGNED COOKIE SESSION</p>
        <h1>
          CAP_LOGIN
          <span className="gradient-text"> 登录演练</span>。
        </h1>
        <p>
          登录接口写入 HMAC 签名 Cookie。Proxy 在页面渲染前校验签名：未登录访问
          /protected 会被重定向回这里，登录后才会放行。
        </p>
      </div>
      <div className="panel" style={{ maxWidth: 520 }}>
        <div className="panel-title">
          <h2>演示账号</h2>
          <span>HttpOnly · SameSite=Lax</span>
        </div>
        <LoginForm next={next} />
      </div>
      <div className="sample-links">
        <Link className="button" href="/protected">
          直接访问受保护页
        </Link>
        <Link className="button" href="/console">
          运行会话探针
        </Link>
      </div>
    </main>
  );
}
