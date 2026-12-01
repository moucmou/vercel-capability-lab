import type { Metadata } from "next";
import Link from "next/link";
import { getActionCount } from "@/lib/state";
import { runAction } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Server Actions",
  description: "原生表单 + Server Action 的可观察样例。",
};

export default async function ActionsPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string }>;
}) {
  const params = await searchParams;
  const ran = params.action === "ok";
  const count = getActionCount();

  return (
    <main className="shell page-shell">
      <div className="page-hero">
        <p className="eyebrow">SERVER ACTIONS</p>
        <h1>
          原生表单，
          <span className="gradient-text">也能跑 Action</span>。
        </h1>
        <p>
          这张表单在关闭 JavaScript 时也能提交：Next.js 会把 ACTION_ID 渲染成隐藏字段，服务端执行动作、写入 Cookie 并重定向。控制台探针正是按这个渐进增强路径验证的。
        </p>
      </div>
      <div className="panel">
        <div className="panel-title">
          <h2>Action 状态</h2>
          <span>progressive enhancement</span>
        </div>
        <div className="kv-list">
          <div className="kv-row">
            <span className="kv-key">action_count</span>
            <span className="kv-value" data-action-count={count}>
              {count}
            </span>
          </div>
          <div className="kv-row">
            <span className="kv-key">last_action</span>
            <span className="kv-value" data-action-status={ran ? "ok" : "none"}>
              {ran ? "CAP_ACTION_OK" : "none"}
            </span>
          </div>
          <div className="kv-row">
            <span className="kv-key">cookie</span>
            <span className="kv-value">cap_action=ok（非 HttpOnly）</span>
          </div>
        </div>
        <form action={runAction} className="sample-links">
          <input type="hidden" name="probe" value="1" />
          <button className="button button-primary" type="submit">
            提交 Server Action
          </button>
        </form>
      </div>
      <div className="sample-links">
        <Link className="button" href="/console">
          运行 Server Action 探针
        </Link>
        <Link className="button" href="/render">
          返回渲染样例
        </Link>
      </div>
    </main>
  );
}
