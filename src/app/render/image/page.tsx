import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "图片优化",
  description: "next/image 的 srcset、优化 URL 与目标平台改写。",
};

export default function ImagePage() {
  return (
    <main className="shell page-shell">
      <div className="page-hero">
        <p className="eyebrow">NEXT/IMAGE</p>
        <h1>
          验收
          <span className="gradient-text">实际改写后的 URL</span>。
        </h1>
        <p>
          页面上是一张 446KB 的 PNG。Vercel 通常改写为 /_next/image；其他平台可能改写为图片处理参数。控制台会读取这里生成的 srcset，拉取第一个候选，而不是假定固定路径。
        </p>
      </div>
      <div className="panel">
        <div className="panel-title">
          <h2>优化图片</h2>
          <span>width=640 · sizes=responsive</span>
        </div>
        <div data-cap-image="1" style={{ marginTop: 12 }}>
          <Image
            src="/lab-image.png"
            alt="Capability Lab sample screenshot"
            width={1280}
            height={720}
            sizes="(max-width: 760px) 100vw, 640px"
            style={{ width: "100%", height: "auto", borderRadius: 12 }}
          />
        </div>
        <p className="note" style={{ marginTop: 12 }}>
          源文件 446KB；优化后应显著变小，并返回 image/webp 或 image/avif（取决于 Accept 与平台实现）。
        </p>
      </div>
      <div className="sample-links">
        <Link className="button" href="/console">
          运行图片探针
        </Link>
        <Link className="button" href="/render">
          返回渲染样例
        </Link>
      </div>
    </main>
  );
}
