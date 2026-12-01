# Vercel Capability Lab

一次部署，跑遍 Vercel 的渲染、函数、边缘、缓存、数据与可观测性能力；每一项都能在浏览器中执行、记录证据、导出基线，再在 EdgeOne Makers（或任何目标平台）上用同一份代码复跑并对比。

- 线上源基线：<https://vercel-capability-lab-two.vercel.app/console>
- 能力项：**83**（68 个自动探针 + 15 个控制台核对项）
- 最近源基线：**62 PASS / 1 DIFF / 5 SKIP / 0 GAP**（2026-12-01，Vercel Production）
- 源部署：`dpl_4pGD9gB8H1kXC99W5usfG6czCniZ`，Node `v24.22.3`，函数区域 `iad1`
- 唯一的 DIFF 是 `after()` 轮询命中了另一个函数实例，进程内状态不共享；这是多实例部署的预期边界，不是 `after()` 调度失败

## 它解决什么问题

迁移失败往往不是页面打不开，而是缓存语义、边缘重写、请求体上限、平台元数据、定时任务、图片 URL、错误边界这些“看不见的边界”没有被逐项验证。

这个应用把 Vercel 能力拆成可点击的卡片：

1. 点击“运行探针”会从当前浏览器发起真实请求；
2. 每项返回 `PASS / DIFF / GAP / SKIP / ERROR`，并保留检查项、预期值、实际值、耗时与原始观测；
3. 点击“导出基线 JSON”保存源端证据；
4. 在目标平台打开同一控制台，导入源基线，再跑一遍；
5. 每张卡片显示“基线 → 当前”，直接得到需要改代码、改配置还是可以接受的差异。

## 本地运行

```bash
npm install
LAB_ENV_LABEL=local \
NEXT_PUBLIC_LAB_ENV=local \
NEXT_PUBLIC_SITE_URL=http://localhost:3000 \
CRON_SECRET=cap-lab-cron \
REVALIDATE_SECRET=cap-lab-revalidate \
DRAFT_SECRET=cap-lab-draft \
WEBHOOK_SECRET=cap-lab-webhook \
AUTH_SECRET=cap-lab-session-signing-key \
npm run dev
```

打开 <http://localhost:3000/console>。

生产构建：

```bash
npm run build
npm run start
```

`package.json` 的 `engines.node` 为 `24.x`：Vercel 与 EdgeOne Makers 都能落到 Node 24，避免把“构建 Node / 运行 Node 不一致”误判成应用差异。

## 部署到 Vercel

本项目已经部署到：

```text
https://vercel-capability-lab-two.vercel.app
```

从源码重新部署：

```bash
npx vercel@latest deploy --prod
```

生产环境变量：

| 变量 | 用途 |
| --- | --- |
| `LAB_ENV_LABEL` | 服务端环境标签，进入身份面板与结果文件 |
| `NEXT_PUBLIC_LAB_ENV` | 浏览器可见环境标签 |
| `NEXT_PUBLIC_BUILD_STAMP` | 构建标记 |
| `NEXT_PUBLIC_SITE_URL` | canonical / OG 的绝对 URL |
| `NEXT_PUBLIC_GIT_COMMIT_SHA` | 非 Git 触发部署时，显式绑定源码提交 SHA（公开值） |
| `AUTH_SECRET` | 会话 Cookie 的 HMAC 密钥 |
| `CRON_SECRET` | 平台 Cron 的 Bearer 密钥 |
| `REVALIDATE_SECRET` | 按路径/标签失效接口的 Bearer 密钥 |
| `DRAFT_SECRET` | 开启 Draft Mode 的密钥 |
| `WEBHOOK_SECRET` | Webhook HMAC 校验密钥 |

可选的平台数据探针（不配置时显示 `SKIP`，不会伪造通过）：

```text
BLOB_READ_WRITE_TOKEN
KV_REST_API_URL / KV_REST_API_TOKEN
EDGE_CONFIG
POSTGRES_URL / DATABASE_URL
AI_GATEWAY_API_KEY
```

所有自动探针还接受应用内置的演示密钥，因此不必把生产 Secret 暴露给浏览器也能一键运行。演示密钥只用于演练，不是生产安全方案。

## 能力地图

| 能力面 | 自动探针 | 控制台核对 | 代表项 |
| --- | ---: | ---: | --- |
| 交付与内容分发 | 18 | 1 | 静态资产、不可变构建资产、ETag/304、Range、压缩、HTTP 协议、TLS、静态页、next.config headers/redirects/rewrites、vercel.json 路由、图片优化、OG、Metadata、sitemap/robots/manifest、next/script、图片 CDN |
| 渲染与路由 | 8 | 0 | SSR、流式 SSR、动态路由、catch-all、404、错误边界、Draft Mode、Server Actions |
| 函数与 API | 14 | 0 | Node 运行时、请求头、JSON/表单/multipart、请求体上限、大响应、`maxDuration`、`after()`、ReadableStream、SSE、状态码、500、Cron 鉴权 |
| Proxy 与边缘 | 9 | 0 | 请求头注入、重定向、重写、登录门禁、matcher 排除、地理头、追踪 ID、Legacy Edge Runtime、A/B、多租户 |
| 缓存与失效 | 2 | 0 | ISR + `revalidatePath`、`unstable_cache` + `revalidateTag` |
| 数据与平台服务 | 6 | 3 | Blob、KV、Edge Config、Postgres、AI Gateway、Flags；数据运维、Queues/Workflows、Flags Explorer |
| 认证与安全 | 5 | 2 | 签名 Cookie 会话、Cookie 属性、CORS、Webhook HMAC、安全头；Deployment Protection、WAF |
| 平台与构建 | 2 | 7 | 环境变量、`VERCEL_*` 系统变量；Git 部署、Preview、回滚、域名/备案、Cron 调度、Skew/Fluid、构建缓存 |
| 可观测性 | 4 | 2 | Analytics、Speed Insights、Instrumentation、请求追踪；日志/Drain、Analytics 数据 |

完整清单见 [`src/lib/capability-catalog.ts`](src/lib/capability-catalog.ts)，探针实现见 [`src/lib/probes.ts`](src/lib/probes.ts)。

## 关键样例路由

| 路径 | 验证点 |
| --- | --- |
| `/console` | 能力控制台、运行全部、导出/导入基线、报告 |
| `/api/health` | Node 运行时、部署/区域/Git 元数据、instrumentation |
| `/api/echo` | JSON/表单回显、Proxy 请求头、vercel.json 平台头 |
| `/api/stream`、`/api/sse` | 分块与 SSE 首块/完成 |
| `/api/after`、`/api/after/status` | `after()` 后台任务与多实例状态边界 |
| `/api/cache/time` | `unstable_cache` + 标签失效 |
| `/api/revalidate` | `revalidatePath` / `revalidateTag` |
| `/api/upload`、`/api/body-limit` | multipart、请求体上限 |
| `/api/probe/*` | Blob/KV/Edge Config/Postgres/AI Gateway 可选往返 |
| `/render/static`、`/render/ssr`、`/render/isr` | 静态、动态、ISR |
| `/render/streaming` | Suspense 流式 |
| `/render/image`、`/render/metadata`、`/api/og` | 图片优化、Metadata、ImageResponse |
| `/render/draft`、`/render/throw`、`/render/unknown` | Draft Mode、错误边界、404 |
| `/actions`、`/protected`、`/login` | Server Action、签名 Cookie、Proxy 门禁 |
| `/redirect/source`、`/rewrite/source`、`/vercel-redirect`、`/proxy-redirect`、`/proxy-rewrite` | 四种跳转/重写路径 |

## 迁移实测（2026-12-01）

同一份应用、同一套 68 个自动探针，先在 Vercel Production 建源基线，再迁到 EdgeOne Makers：

| 平台 | PASS | DIFF | GAP | SKIP | 说明 |
| --- | ---: | ---: | ---: | ---: | --- |
| Vercel `dpl_4PkXYiNqWUfkNqCmzCafXddTW4c8` | 62 | 1 | 0 | 5 | 唯一 DIFF 是 `after()` 状态查询跨实例 |
| Makers `makers-jnc08zfnrt60` / `dpcea89nvkrz` | 47 | 11 | 5 | 5 | Node 24.11.1，mainland |

5 个 GAP：

1. 未知 slug 返回 **200 软 404**，不是 404；
2. `runtime="edge"` 的 App Route 在 Makers 返回 **500**；
3. `revalidatePath` 不清理 **EdgeOne CDN 缓存**，按路径失效不立即生效；
4. `unstable_cache` 在同一实例连续读取仍不复用，运行时缓存需外置；
5. 没有 `VERCEL_*` 系统变量，目标用 `eo-pages-deployment-id`、`eo-log-uuid`、`x-cube-request-id` 等替代。

完整逐项证据、DIFF 处理建议与 15 个控制台核对项见 [MIGRATION-REPORT.md](MIGRATION-REPORT.md)。

## 基线文件

`baseline-vercel.json` 是本次 Vercel Production 的源基线，包含：

- 部署身份（platform / environment / deploymentId / region / node / host / label）；
- 68 个自动探针的 status、checks、observations、duration；
- 15 个控制台核对项的备注字段。

在目标平台导入：

1. 打开目标部署的 `/console`；
2. 点击“导入基线”，选择 `baseline-vercel.json`；
3. 点击“运行全部自动探针”；
4. 卡片底部显示 `基线 PASS`，顶部横幅汇总“相同 / 变化 / 缺失”；
5. “报告”视图可复制 Markdown 表格，或再次导出目标基线。

## 迁移到 EdgeOne Makers 的关注点

这套应用刻意保留了 Vercel 的平台语义，因此目标端差异会直接暴露：

- `vercel.json` 的 redirects/headers/crons 不是目标平台契约，需要迁到 `edgeone.json`、边缘规则或独立调度；
- `runtime = "edge"` 的 Route Handler 在 Makers 上可能缺少 Next.js 16 edge 入口；
- 图片优化可能从 `/_next/image` 改写为 `imageMogr2`，验收应跟随实际 URL；
- `VERCEL_*`、`x-vercel-*`、`x-vercel-cache` 不会在目标端出现，依赖这些字段的逻辑要替换；
- `after()` 的后台执行与“状态查询是否命中同一实例”要分开判断；
- 进程内状态、内存队列与 `unstable_cache` 的跨实例语义必须用外部存储或目标端数据缓存重建；
- Cron 端点可调用不代表平台已注册调度，需要在目标端单独创建并等待真实触发；
- 默认预览域名、备案、自定义域名与回滚保留期是生产切流的硬门槛。

## 目录

```text
src/app/console            能力控制台
src/app/api                Route Handlers / 探针后端
src/app/render             渲染样例
src/components             Console、登录表单、站点头
src/lib/capability-catalog 83 项能力元数据
src/lib/probes             68 个浏览器探针
src/lib/session.ts         HMAC 会话
src/proxy.ts               Middleware / Proxy
src/instrumentation.ts     register() / onRequestError
vercel.json                crons / redirects / headers
```
