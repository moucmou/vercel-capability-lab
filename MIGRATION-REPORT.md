# Vercel → EdgeOne Makers 迁移对照报告

- 日期：2026-12-01
- 源：Vercel Production，`vercel-capability-lab-two.vercel.app`
- 目标：EdgeOne Makers，`migraq-capability-lab-20261201-hami2bib.zh-cn.edgeone.cool`（预览域名需要 `eo_token/eo_time`）
- 结论：**核心业务面可运行**；47 PASS / 11 DIFF / 5 GAP / 5 SKIP（68 个自动探针），另有 15 个控制台/人工核对项未全部完成。**未做生产割接、DNS、数据搬迁。**

## 1. 部署身份

| 项 | Vercel | EdgeOne Makers |
| --- | --- | --- |
| 平台 / 环境 | vercel / production | other / production |
| 部署 ID | `dpl_4PkXYiNqWUfkNqCmzCafXddTW4c8` | `dpcea89nvkrz`（初始 `dp7i5fkvaphm`） |
| 源码提交 | `192f37f27b229d237edda4157562b2d7ba267509` | 构建 `2b38fb6`；health env `cf9c531012b632f74f72bd9ed0aaba0f01035234` |
| Node | `v24.22.3` | `v24.11.1` |
| 区域 / 可用区 | `iad1` | `mainland` / `zone-3xx76vzcu830` |
| 主机 | `vercel-capability-lab-two.vercel.app` | `migraq-capability-lab-20261201-hami2bib.zh-cn.edgeone.cool` |
| 构建 / 框架 | Next.js 16.4.6，Next build | Next.js 16.4.6，`npm install` + `npm run build`，Node 24.11.0 |

> 目标 health 的 commit 来自 `NEXT_PUBLIC_GIT_COMMIT_SHA=cf9c531…`（初始迁移源提交）；目标实际构建提交是 `2b38fb6`。这说明“应用自报 commit”与“平台部署 commit”必须分开记录，不能被当成同一字段。

## 2. 总量对比

| 状态 | Vercel | Makers | 含义 |
| --- | ---: | ---: | --- |
| PASS | 62 | 47 | 语义一致 |
| DIFF | 1 | 11 | 可运行但机制不同 |
| GAP | 0 | 5 | 不可用或必须改造 |
| SKIP | 5 | 5 | 未配置/未启用 |
| ERROR | 0 | 0 | 探针异常 |

### 分类对比

| 能力面 | Vercel PASS/DIFF/GAP/SKIP | Makers PASS/DIFF/GAP/SKIP |
| --- | --- | --- |
| 交付与内容分发 | 18 / 0 / 0 / 0 | 13 / 5 / 0 / 0 |
| 渲染与路由 | 8 / 0 / 0 / 0 | 7 / 0 / 1 / 0 |
| 函数与 API | 13 / 1 / 0 / 0 | 12 / 2 / 0 / 0 |
| Proxy 与边缘 | 9 / 0 / 0 / 0 | 7 / 1 / 1 / 0 |
| 缓存与失效 | 2 / 0 / 0 / 0 | 0 / 0 / 2 / 0 |
| 数据与平台服务 | 1 / 0 / 0 / 5 | 1 / 0 / 0 / 5 |
| 认证与安全 | 5 / 0 / 0 / 0 | 5 / 0 / 0 / 0 |
| 平台与构建 | 2 / 0 / 0 / 0 | 1 / 0 / 1 / 0 |
| 可观测性 | 4 / 0 / 0 / 0 | 1 / 3 / 0 / 0 |

## 3. GAP：必须改造或明确接受

### `render.not-found` — 未知 slug 返回 HTTP 200

- 现象：未知 slug 返回 HTTP 200（软 404），虽然应用自带的 CAP_NOT_FOUND 文案可见。
- 处理：在 Makers 配置真实的 404 fallback/状态码，或在 Proxy/函数层显式返回 404；把状态码纳入 CDN 与监控验收。
  - `HTTP 404` (required): 预期 `404`，实际 `200`

### `edge.edge-runtime` — Edge 路由运行时 ?

- 现象：`runtime="edge"` 的 App Route 在 Makers 返回 500；构建成功但运行时无 Next.js Edge 入口。
- 处理：将 `/api/edge` 改为 Node 运行时，或用 Makers Edge Functions 单独实现真正的边缘逻辑；不要把它当作可平移能力。
  - `HTTP 状态` (required): 预期 `200`，实际 `500`
  - `Edge 运行时` (required): 预期 `包含 edge`，实际 `(none)`
  - `区域` (optional): 预期 `存在`，实际 `(none)`
  - `国家` (optional): 预期 `存在`，实际 `(none)`

### `render.isr` — ISR 2026-12-01T09:21:23.587Z → 2026-12-01T09:21:23.587Z → 2026-12-01T09:21:23.587Z（Cache Miss, age=0）

- 现象：`revalidatePath` 返回 200，但页面时间戳不变；响应显示 EdgeOne CDN `Cache Hit` / `age`，按路径失效没有清除 CDN 缓存。
- 处理：把“源站 ISR 再生”和“CDN 缓存清除”分开：接入 EdgeOne 缓存刷新/标签失效，或明确接受 `s-maxage` 窗口内的 stale 读。
  - `失效后更新` (required): 预期 `第三次变化`，实际 `2026-12-01T09:21:23.587Z → 2026-12-01T09:21:23.587Z`

### `cache.unstable-cache` — unstable_cache 2026-12-01T09:21:25.701Z → 2026-12-01T09:21:26.150Z → 2026-12-01T09:21:27.375Z

- 现象：同一实例、同一 token 的连续读取仍返回不同 cachedAt，`unstable_cache` 在 Makers 上没有跨请求复用；标签失效只是让每次都不缓存。
- 处理：把运行时缓存外置到 TencentDB for Redis/EdgeOne KV，或实现共享数据缓存适配器；不要依赖进程内 `unstable_cache`。
  - `缓存复用` (required): 预期 `同一 token 两次相同`，实际 `2026-12-01T09:21:25.701Z / 2026-12-01T09:21:26.150Z`

### `functions.vercel-metadata` — 平台 other / 环境 production / 区域 ?

- 现象：Makers 不提供 `VERCEL_*` 系统变量；目标请求头提供 `eo-pages-deployment-id`、`eo-pages-host`、`eo-log-uuid`、`x-cube-request-id` 等替代身份。
- 处理：用构建注入 env 或目标请求头重写依赖 `VERCEL_DEPLOYMENT_ID`/`VERCEL_REGION`/`VERCEL_GIT_COMMIT_SHA` 的日志、灰度和回滚逻辑。
  - `平台识别` (required): 预期 `vercel`，实际 `other`
  - `VERCEL_DEPLOYMENT_ID` (required): 预期 `存在`，实际 `(none)`
  - `VERCEL_REGION` (required): 预期 `存在`，实际 `(none)`

## 4. DIFF：可运行但机制/配置不同

| ID | Makers 观测 | 迁移动作 |
| --- | --- | --- |
| `delivery.compression` | 32KB 文本未压缩。 | 在 EdgeOne/自定义域名启用 Brotli/Gzip 压缩规则，并复测 HTML/JSON/JS。 |
| `delivery.http-protocol` | 预览域名使用 HTTP/1.1。 | 在自定义域名/CDN 配置启用 HTTP/2 或 HTTP/3；预览域名不代表生产协议。 |
| `delivery.tls` | HTTPS 正常，但未下发 HSTS。 | 在 EdgeOne 自定义域名配置 HSTS；预览域名不承诺生产安全头。 |
| `delivery.image` | `/_next/image` 404；`next/image` 被改写为 `imageMogr2/.../format/webp`，640w 返回 6.7KB WebP。 | 验收目标改写后的 URL、格式协商与缓存头，不要求 `/_next/image` 存在。 |
| `delivery.metadata` | canonical/og:image 指向 `http://localhost:3000`，因为目标未设置 `NEXT_PUBLIC_SITE_URL`。 | 设置目标域名（最好是已备案自定义域名）并重新构建；检查所有绝对 URL。 |
| `functions.body-limit` | 5MB 请求被目标接受并完整读取；Vercel 在约 4.5MB 返回 413。 | 上限不同不是故障；在应用层显式限制并记录，避免大请求拖垮函数。 |
| `functions.large-response` | 1MB 正文完整，但未压缩。 | 启用压缩并检查大导出的超时/内存与 CDN 缓存。 |
| `edge.geo-headers` | 目标用 `eo-connecting-ip`、`eo-connecting-geo`、`geo` 提供 IP/国家/城市；没有 `x-vercel-ip-*`。 | 重写地理、合规、定价与风控逻辑，读取目标头；不要兼容性假设。 |
| `delivery.analytics` | `window.va` 存在但 `/_vercel/insights/script.js` 404。 | 替换为腾讯云 RUM/自建采集；移除或按平台守卫 Vercel Analytics 包。 |
| `delivery.speed-insights` | `window.si` 存在但 `/_vercel/speed-insights/script.js` 404。 | 同样替换为 RUM/APM，并重新定义 Core Web Vitals 口径。 |
| `edge.request-tracing` | 追踪头存在但名称不同：`eo-log-uuid`、`x-cube-request-id`、`x-scf-request-id`；没有 `x-vercel-id`。 | 日志检索、告警与客服排障改用目标请求 ID；把响应头映射写入观测管线。 |

> 另有 `functions.background-after` 在 Vercel 为 DIFF（多实例状态不共享），在 Makers 为 PASS（状态查询命中同一实例）。这是目标端当前调度/实例行为的差异，不能据此认为 `after()` 语义更强；生产仍需外部状态。

## 5. PASS 的关键能力

目标端通过的关键项包括：`delivery.static-asset`, `delivery.immutable-asset`, `delivery.etag-304`, `delivery.range-request`, `delivery.static-page`, `delivery.next-headers`, `delivery.next-redirect`, `delivery.next-rewrite`, `delivery.vercel-redirect`, `delivery.vercel-headers`, `delivery.og`, `delivery.metadata-routes`, `delivery.next-script`, `render.ssr`, `render.streaming-page`, `render.dynamic-route`, `render.catch-all`, `render.error-boundary`, `render.draft-mode`, `render.server-action`, `render.cookies`, `functions.node-runtime`, `functions.env-vars`, `functions.request-headers`, `functions.body-json`, `functions.body-form`, `functions.multipart`, `functions.max-duration`, `functions.background-after`, `functions.stream-api`, `functions.sse`, `functions.cors`, `functions.webhook-hmac`, `functions.status-code`, `functions.error-500`, `functions.cron-auth`, `functions.instrumentation`, `security.headers`, `security.session-cookie`, `edge.proxy-headers`, `edge.proxy-redirect`, `edge.proxy-rewrite`, `edge.proxy-auth-gate`, `edge.proxy-matcher`, `edge.ab-variant`, `edge.tenant-resolution`, `data.flags`。

其中值得强调的：

- **edgeone.json 路由生效**：`/vercel-redirect` 308、`/api/echo` 的 `x-cap-vercel-header` 均通过，说明 `vercel.json` 的 redirects/headers 已被确定性翻译并由平台执行。

- **Next 框架层可运行**：SSR、Server Actions、Draft Mode、Cookie 会话、Proxy 重定向/重写/门禁/matcher、SSE、流式 API、OG、元数据路由、图片改写均通过。

- **安全边界**：Webhook HMAC、CORS、Cookie HttpOnly、Cron Bearer 鉴权通过。

- **静态与缓存**：静态页构建戳一致；静态资产 ETag/304、Range、immutable 缓存通过。

## 6. 人工/控制台核对项

| ID | 状态 | 说明 |
| --- | --- | --- |
| `manual.git-deploy` | 部分通过 | Vercel 为 CLI 部署但携带 commit 元数据；Makers 为 GitHub Git import，构建提交 `f7048f8`，体检提交 `2b38fb6`。 |
| `manual.preview-env` | 未验证 | Makers 仅创建 Production 环境；Preview/环境隔离未验证。 |
| `manual.rollback` | 未验证 | Vercel 有历史部署；Makers 回滚/保留期未演练。 |
| `manual.deployment-protection` | 差异 | Vercel 生产匿名可访问；Makers 预设域名需要 `eo_token/eo_time` 预览令牌，生产需自定义域名。 |
| `manual.firewall` | 未验证 | 两侧 WAF/Bot/限流均未配置或未回放误报样本。 |
| `manual.logs-drains` | 部分通过 | Makers 构建日志可经 API 获取；日志 Drain/告警未配置。 |
| `manual.analytics-dashboard` | 未验证 | Vercel 脚本可用但控制台数据未核对；Makers 无 Analytics。 |
| `manual.domains` | 未验证/阻断 | Makers 仅 `zh-cn.edgeone.cool` 预览域名，无自定义域名、TLS 证书或 ICP 备案。 |
| `manual.cron-schedule` | 部分通过 | 端点 Bearer 鉴权通过；`edgeone.json` 未翻译 `crons`，需在 Makers 单独创建调度并等待真实触发。 |
| `manual.flags-explorer` | 未验证 | 目标没有 Flags Explorer；本地 Flag 求值通过。 |
| `manual.skew-fluidity` | 未验证 | 发布期间的 Skew Protection / 滚动发布 / 并发模型未压测。 |
| `manual.build-cache` | 差异 | Vercel 构建缓存命中、约 20s；Makers 首次构建约 57s，缓存策略不同。 |
| `manual.queues-workflows` | 未使用 | 应用未使用 Vercel Queues/Workflows/Sandbox。 |
| `manual.data-ops` | 未验证 | 五个数据探针全部 SKIP；未做 Blob/KV/Postgres 数据搬迁、校验和或回滚。 |
| `manual.image-cdn` | 部分通过 | 目标 imageMogr2 返回 WebP；CDN TTL/回源成本/多区域命中未量化。 |

## 7. 方法与限制

- 源基线与目标基线由同一个应用、同一套 68 个浏览器探针生成；源基线导入目标控制台后逐项对比。
- 源基线：Vercel `dpl_4PkXYiNqWUfkNqCmzCafXddTW4c8`，commit `192f37f`，Node `v24.22.3`，区域 `iad1`。
- 目标基线：Makers `makers-jnc08zfnrt60` / `dpcea89nvkrz`，Node `v24.11.1`，区域 mainland；初始迁移部署 `dp7i5fkvaphm`，随后为探针头识别修复做了 `2b38fb6` 应用提交。
- 未验证：自定义域名/ICP/TLS、WAF/Bot/限流、日志 Drain、生产回滚、Preview 环境、真实 Cron 调度、数据搬迁（Blob/KV/Edge Config/Postgres/AI Gateway 全部 SKIP）。
- `after()` 的状态查询使用进程内 Map；Vercel 出现跨实例 404 是预期，不代表 `after()` 未执行。
- 目标预览域名需要短时 `eo_token/eo_time`；不得作为生产入口。

## 8. 建议的下一步

1. 先处理 5 个 GAP：404 状态码、Edge Runtime、ISR 的 CDN 清除、运行时缓存外置、`VERCEL_*` 元数据替换。
2. 配置自定义域名/ICP/TLS/HSTS/压缩/HTTP2，再复跑 `delivery.*` 与 `edge.geo-headers`。
3. 用真实数据源替换 Mock 存储，执行 Blob/KV/Postgres 的校验和与回滚演练。
4. 在 Makers 单独创建 Cron/Schedules 并验证时区、重试、并发与幂等。
5. 用同一控制台做 1% → 10% → 50% → 100% 切流与回滚演练；保留 Vercel 项目直到证据完整。

