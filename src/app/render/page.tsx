import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "渲染样例",
  description:
    "静态生成、SSR、ISR、流式渲染、动态路由、Draft Mode、错误边界与图片优化的可观察样例。",
};

const samples = [
  {
    href: "/render/static",
    title: "静态生成",
    body: "构建时写入时间戳，连续请求应保持一致。",
    route: "/render/static",
  },
  {
    href: "/render/ssr",
    title: "动态 SSR",
    body: "每次请求重新渲染，读取请求头与部署身份。",
    route: "/render/ssr",
  },
  {
    href: "/render/isr",
    title: "ISR 30s",
    body: "缓存命中、后台再生，以及按路径主动失效。",
    route: "/render/isr",
  },
  {
    href: "/render/streaming",
    title: "Suspense 流式",
    body: "先返回外壳，再流式补上 1.2 秒后的慢块。",
    route: "/render/streaming",
  },
  {
    href: "/render/hello",
    title: "动态路由",
    body: "generateStaticParams + dynamicParams=false。",
    route: "/render/[slug]",
  },
  {
    href: "/render/docs/a/b/c",
    title: "Catch-all",
    body: "多层路径参数在网关与 CDN 之间是否完整保留。",
    route: "/render/docs/[...slug]",
  },
  {
    href: "/render/draft",
    title: "Draft Mode",
    body: "带密钥开启预览 Cookie，再关闭并复核。",
    route: "/render/draft",
  },
  {
    href: "/render/image",
    title: "图片优化",
    body: "next/image 的 srcset 与目标端实际改写 URL。",
    route: "/render/image",
  },
  {
    href: "/render/metadata",
    title: "Metadata",
    body: "OG、Twitter Card、canonical 与社交图片。",
    route: "/render/metadata",
  },
  {
    href: "/render/throw",
    title: "错误边界",
    body: "故意抛错，检查 500 与 error.tsx。",
    route: "/render/throw",
  },
];

export default function RenderIndexPage() {
  return (
    <main className="shell page-shell">
      <div className="page-hero">
        <p className="eyebrow">RENDERING SAMPLES</p>
        <h1>
          同一份代码，
          <span className="gradient-text">不同渲染路径</span>。
        </h1>
        <p>
          每个页面只做一件事，方便在源端与目标端之间逐项对比。打开控制台运行对应探针，或直接访问页面观察时间戳与响应头。
        </p>
      </div>
      <div className="sample-grid">
        {samples.map((sample) => (
          <Link className="sample-card" href={sample.href} key={sample.href}>
            <strong>{sample.title}</strong>
            <span>{sample.body}</span>
            <code>{sample.route}</code>
          </Link>
        ))}
      </div>
      <div className="sample-links">
        <Link className="button button-primary" href="/console">
          回到能力控制台
        </Link>
        <Link className="button" href="/">
          返回总览
        </Link>
      </div>
    </main>
  );
}
