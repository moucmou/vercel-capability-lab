import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "流式渲染",
};

async function SlowBlock() {
  await new Promise((resolve) => setTimeout(resolve, 1200));
  return (
    <div className="panel" data-slow-block="1">
      <div className="panel-title">
        <h2>异步慢块</h2>
        <span>1.2s</span>
      </div>
      <p className="marker">stream-done {new Date().toISOString()}</p>
      <p className="note">
        这一段在 Suspense 边界内，应该在页面外壳之后以单独的流式分块到达。
      </p>
    </div>
  );
}

export default function StreamingPage() {
  return (
    <main className="shell page-shell">
      <div className="page-hero" data-stream-shell="1">
        <p className="eyebrow">STREAMING SSR</p>
        <h1>
          先给外壳，
          <span className="gradient-text">再补慢块</span>。
        </h1>
        <p>
          首字节应该在慢块完成之前到达。控制台探针会记录首块时间、分块数量与完成标记；如果目标网关缓冲响应，首块时间会接近总时长。
        </p>
      </div>
      <Suspense
        fallback={
          <div className="panel" data-stream-fallback="1">
            <div className="panel-title">
              <h2>等待慢块</h2>
              <span>fallback</span>
            </div>
            <p className="note">这段 fallback 应随外壳立即发送。</p>
          </div>
        }
      >
        <SlowBlock />
      </Suspense>
      <div className="sample-links">
        <Link className="button" href="/console">
          运行流式探针
        </Link>
        <Link className="button" href="/render">
          返回渲染样例
        </Link>
      </div>
    </main>
  );
}
