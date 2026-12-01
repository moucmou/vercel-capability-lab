import type { Metadata } from "next";
import Link from "next/link";

export const revalidate = 30;

export const metadata: Metadata = {
  title: "ISR 缓存",
};

export default function IsrPage() {
  const renderedAt = new Date().toISOString();
  const commit = process.env.VERCEL_GIT_COMMIT_SHA ?? "local-build";
  const region = process.env.VERCEL_REGION ?? "unknown";

  return (
    <main className="shell page-shell">
      <div className="page-hero">
        <p className="eyebrow">INCREMENTAL STATIC REGENERATION</p>
        <h1>
          静止 30 秒，
          <span className="gradient-text">再后台再生</span>。
        </h1>
        <p>
          短时间内连续请求应拿到同一个渲染时间；超过窗口或调用按路径失效后才会更新。迁移时不要只比较缓存头名称，要比较这个时间戳的语义。
        </p>
      </div>
      <div className="panel">
        <div className="panel-title">
          <h2>ISR 快照</h2>
          <span>revalidate = 30</span>
        </div>
        <div className="kv-list">
          <div className="kv-row">
            <span className="kv-key">rendered_at</span>
            <span className="kv-value" data-isr-time={renderedAt}>
              {renderedAt}
            </span>
          </div>
          <div className="kv-row">
            <span className="kv-key">revalidate</span>
            <span className="kv-value">30s</span>
          </div>
          <div className="kv-row">
            <span className="kv-key">region</span>
            <span className="kv-value">{region}</span>
          </div>
          <div className="kv-row">
            <span className="kv-key">commit</span>
            <span className="kv-value">{commit.slice(0, 16)}</span>
          </div>
        </div>
      </div>
      <div className="sample-links">
        <Link className="button" href="/render/static">
          对比静态页
        </Link>
        <Link className="button" href="/console">
          运行 ISR 探针
        </Link>
      </div>
    </main>
  );
}
