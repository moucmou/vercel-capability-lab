import Link from "next/link";

export default function NotFound() {
  return (
    <main className="shell page-shell">
      <div className="error-box">
        <p className="eyebrow">HTTP 404</p>
        <h1>CAP_NOT_FOUND</h1>
        <p>
          这个路径没有匹配的页面或静态参数。如果你是在验证目标平台的 404
          行为，请确认返回码是 404，并且这段应用自己的文案仍然存在。
        </p>
        <div className="sample-links" style={{ justifyContent: "center" }}>
          <Link className="button button-primary" href="/console">
            返回能力控制台
          </Link>
          <Link className="button" href="/">
            返回总览
          </Link>
        </div>
      </div>
    </main>
  );
}
