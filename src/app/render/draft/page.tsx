import type { Metadata } from "next";
import Link from "next/link";
import { draftMode } from "next/headers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Draft Mode",
};

export default async function DraftPage() {
  const mode = await draftMode();
  const enabled = mode.isEnabled;

  return (
    <main className="shell page-shell">
      <div className="page-hero">
        <p className="eyebrow">DRAFT MODE</p>
        <h1>
          预览内容应该
          <span className="gradient-text">绕过缓存</span>。
        </h1>
        <p>
          控制台会带密钥开启 Draft Mode，再读取这一页的草稿状态，最后关闭并复核。目标端如果丢失预览 Cookie，内容编辑流程会直接失效。
        </p>
      </div>
      <div className="panel">
        <div className="panel-title">
          <h2>草稿状态</h2>
          <span>draftMode()</span>
        </div>
        <div className="kv-list">
          <div className="kv-row">
            <span className="kv-key">draft_mode</span>
            <span className="kv-value" data-draft={enabled ? "on" : "off"}>
              {enabled ? "on" : "off"}
            </span>
          </div>
          <div className="kv-row">
            <span className="kv-key">visible_copy</span>
            <span className="kv-value">
              {enabled ? "DRAFT: 尚未发布的段落" : "PUBLISHED: 已发布内容"}
            </span>
          </div>
        </div>
      </div>
      <div className="sample-links">
        <Link className="button" href="/console">
          运行 Draft Mode 探针
        </Link>
        <Link className="button" href="/render">
          返回渲染样例
        </Link>
      </div>
    </main>
  );
}
