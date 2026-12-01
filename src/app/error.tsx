"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[capability-lab] error boundary", {
      message: error.message,
      digest: error.digest,
    });
  }, [error]);

  return (
    <main className="shell page-shell">
      <div className="error-box" data-error-boundary="1">
        <p className="eyebrow">APPLICATION ERROR BOUNDARY</p>
        <h1>CAP_ERROR_BOUNDARY</h1>
        <p>
          页面渲染抛出了异常，错误边界接管了渲染。生产环境通常只显示 digest；只要这段文案与
          500 状态同时存在，就说明应用自己的错误边界仍然生效。
        </p>
        <p className="note">digest: {error.digest ?? "(none)"}</p>
        <div className="sample-links" style={{ justifyContent: "center" }}>
          <button className="button button-primary" type="button" onClick={reset}>
            重试
          </button>
          <Link className="button" href="/console">
            返回控制台
          </Link>
        </div>
      </div>
    </main>
  );
}
