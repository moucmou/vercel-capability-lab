import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-static";

const BUILD_STAMP = new Date().toISOString();
const BUILD_ENV = process.env.LAB_ENV_LABEL ?? "unknown";

export const metadata: Metadata = {
  title: "静态生成",
};

export default function StaticPage() {
  return (
    <main className="shell page-shell">
      <div className="page-hero">
        <p className="eyebrow">STATIC GENERATION</p>
        <h1>
          这一页应该
          <span className="gradient-text">永远不变</span>。
        </h1>
        <p>
          构建时写入时间戳，之后所有请求都应拿到同一份 HTML。连续请求两次；如果时间戳变化，说明目标端把它当成了动态页。
        </p>
      </div>
      <div className="panel">
        <div className="panel-title">
          <h2>构建快照</h2>
          <span>force-static</span>
        </div>
        <div className="kv-list">
          <div className="kv-row">
            <span className="kv-key">build_stamp</span>
            <span className="kv-value" data-build-stamp={BUILD_STAMP}>
              {BUILD_STAMP}
            </span>
          </div>
          <div className="kv-row">
            <span className="kv-key">env_label</span>
            <span className="kv-value">{BUILD_ENV}</span>
          </div>
          <div className="kv-row">
            <span className="kv-key">render_mode</span>
            <span className="kv-value">static</span>
          </div>
        </div>
      </div>
      <div className="sample-links">
        <Link className="button" href="/render/isr">
          对比 ISR 页面
        </Link>
        <Link className="button" href="/console">
          运行静态页探针
        </Link>
      </div>
    </main>
  );
}
