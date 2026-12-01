import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "跳转落点",
};

export default function RedirectTargetPage() {
  return (
    <main className="shell page-shell">
      <div className="page-hero">
        <p className="eyebrow">REDIRECT TARGET</p>
        <h1>
          <span className="marker">CAP_REDIRECT_TARGET</span>
        </h1>
        <p>
          从 next.config、vercel.json 或 Proxy 发起的跳转都应最终落到这里。控制台会检查
          res.redirected 与最终路径。
        </p>
      </div>
      <div className="sample-links">
        <Link className="button" href="/redirect/source">
          next.config 源路径
        </Link>
        <Link className="button" href="/vercel-redirect">
          vercel.json 源路径
        </Link>
        <Link className="button" href="/proxy-redirect">
          Proxy 源路径
        </Link>
      </div>
    </main>
  );
}
