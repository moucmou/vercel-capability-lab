import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000");

const description =
  "一次部署，跑遍 Vercel 的渲染、函数、边缘、缓存、数据与可观测性能力；每一项都可在浏览器中执行并导出双端基线。";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Vercel 能力全景演练台",
    template: "%s · Capability Lab",
  },
  description,
  applicationName: "Vercel Capability Lab",
  openGraph: {
    title: "Vercel 能力全景演练台",
    description,
    type: "website",
    images: [
      {
        url: "/api/og?title=Vercel%20Capability%20Lab",
        width: 1200,
        height: 630,
        alt: "Vercel Capability Lab",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Vercel 能力全景演练台",
    description,
    images: ["/api/og?title=Vercel%20Capability%20Lab"],
  },
};

export const viewport: Viewport = {
  themeColor: "#070b09",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <SiteHeader />
        {children}
        <footer className="site-footer">
          <div className="shell footer-inner">
            <span>Vercel Capability Lab · 迁移验证样板</span>
            <span>
              <a href="/console">控制台</a>
              <a href="/render">渲染样例</a>
              <a href="/actions">Server Action</a>
            </span>
          </div>
        </footer>
        <Analytics />
        <SpeedInsights />
        <Script id="cap-lab-script" strategy="afterInteractive">
          {`window.__CAP_SCRIPT__=true;window.__CAP_SCRIPT_AT__=Date.now();`}
        </Script>
      </body>
    </html>
  );
}
