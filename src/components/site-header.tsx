import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true" />
          <span>
            <strong>Capability Lab</strong>
            <small>Vercel → EdgeOne</small>
          </span>
        </Link>
        <nav className="header-nav" aria-label="主导航">
          <Link href="/">总览</Link>
          <Link href="/console">能力控制台</Link>
          <Link href="/render">渲染样例</Link>
          <Link href="/actions">Actions</Link>
        </nav>
        <Link className="button button-small button-primary" href="/console">
          打开控制台
        </Link>
      </div>
    </header>
  );
}
