import Link from "next/link";
import {
  AUTO_CAPABILITIES,
  CAPABILITIES,
  MANUAL_CAPABILITIES,
} from "@/lib/capability-catalog";
import { CATEGORY_META } from "@/lib/capability-types";

const steps = [
  {
    number: "01",
    title: "在 Vercel 建立源基线",
    body: "部署同一份代码，打开能力控制台，运行全部探针，导出 JSON。基线记录部署 ID、区域、响应头、缓存语义和每一项的 PASS/DIFF/GAP。",
    outputs: [
      "source baseline JSON",
      "部署身份与提交 SHA",
      "平台头与缓存证据",
    ],
  },
  {
    number: "02",
    title: "在 EdgeOne Makers 重跑",
    body: "用同一份代码导入目标平台，保持相同的环境变量名，打开控制台导入源基线并再次运行。导入的基线让每一项直接显示差异。",
    outputs: [
      "target baseline JSON",
      "逐项 PASS / DIFF / GAP",
      "需要改代码或改配置的清单",
    ],
  },
  {
    number: "03",
    title: "按证据决定切流",
    body: "DIFF 不一定是故障，GAP 必须逐项处置。只有功能、性能与回滚同时通过，才把 DNS 从 Vercel 切到目标平台。",
    outputs: ["迁移 Runbook", "回滚演练记录", "生产切流门禁"],
  },
];

export default function HomePage() {
  const categoryRows = Object.entries(CATEGORY_META).map(([key, meta]) => {
    const items = CAPABILITIES.filter((item) => item.category === key);
    return {
      key,
      meta,
      count: items.length,
      auto: items.filter((item) => item.kind === "auto").length,
      examples: items.slice(0, 3).map((item) => item.name),
    };
  });

  return (
    <main className="shell">
      <section className="hero">
        <div>
          <p className="eyebrow">VERCEL → EDGEONE · CAPABILITY LAB</p>
          <h1 className="hero-title">
            把 Vercel 的每一层能力，
            <br />
            变成<span className="gradient-text">可点击的验证项</span>。
          </h1>
          <p className="hero-copy">
            这不是一张功能对照表。这里用真实部署运行 SSR、ISR、Proxy、Server
            Actions、流式渲染、Cron、图片优化、平台元数据、Blob/KV/Postgres
            探针与安全边界；每一项都能在浏览器里执行、记录证据、导出双端基线。
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/console">
              打开能力控制台
            </Link>
            <Link className="button" href="/render">
              查看渲染样例
            </Link>
            <Link className="button" href="/actions">
              Server Action 样例
            </Link>
          </div>
        </div>
        <aside className="hero-terminal" aria-label="控制台摘要">
          <div className="terminal-bar">
            <span />
            <span />
            <span />
            <p>capability-scan</p>
          </div>
          <div className="terminal-body">
            <p>
              <span className="prompt">$</span> readiness --target edgeone
            </p>
            <p className="terminal-muted">
              auto probes ....... {AUTO_CAPABILITIES.length}
            </p>
            <p className="terminal-muted">
              manual checks ...... {MANUAL_CAPABILITIES.length}
            </p>
            <p className="terminal-muted">categories ......... 9</p>
            <p className="terminal-ok">✓ export source baseline</p>
            <p className="terminal-ok">✓ replay on target</p>
            <p className="terminal-ok">✓ diff before cutover</p>
            <p>
              <span className="prompt">$</span> open /console
              <span className="cursor" />
            </p>
          </div>
        </aside>
      </section>

      <section className="stats-grid" aria-label="能力概览">
        <article className="stat-card">
          <p className="stat-label">能力项</p>
          <strong>{CAPABILITIES.length}</strong>
          <span>覆盖 9 个能力面，从 CDN 到数据服务</span>
        </article>
        <article className="stat-card">
          <p className="stat-label">浏览器自动探针</p>
          <strong>{AUTO_CAPABILITIES.length}</strong>
          <span>点击即发起真实请求，带断言与观测值</span>
        </article>
        <article className="stat-card">
          <p className="stat-label">控制台核对项</p>
          <strong>{MANUAL_CAPABILITIES.length}</strong>
          <span>Git、回滚、WAF、日志、域名与配额</span>
        </article>
      </section>

      <section className="section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">HOW IT WORKS</p>
            <h2>先跑基线，再谈迁移</h2>
          </div>
          <p>
            同一个应用、同一组环境变量名、同一套探针。差异来自平台，而不是来自两份不同的代码或不同的测试脚本。
          </p>
        </div>
        <div className="phase-grid">
          {steps.map((step) => (
            <article className="phase-card" key={step.number}>
              <div className="phase-topline">
                <span className="phase-number">{step.number}</span>
                <span className="badge">repeatable</span>
              </div>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
              <ul>
                {step.outputs.map((output) => (
                  <li key={output}>{output}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">CAPABILITY MAP</p>
            <h2>九个能力面，逐项可执行</h2>
          </div>
          <Link className="text-link" href="/console">
            打开控制台 →
          </Link>
        </div>
        <div className="table-wrap">
          <table className="cap-table">
            <thead>
              <tr>
                <th>能力面</th>
                <th>项数</th>
                <th>自动</th>
                <th>代表能力</th>
              </tr>
            </thead>
            <tbody>
              {categoryRows.map((row) => (
                <tr key={row.key}>
                  <td>
                    <span className="dot pass" />
                    {row.meta.label}
                  </td>
                  <td>{row.count}</td>
                  <td>{row.auto}</td>
                  <td>{row.examples.join(" · ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section callout">
        <div>
          <p className="eyebrow">IMPORTANT</p>
          <h2>PASS 不代表等价，GAP 也不一定是故障</h2>
          <p>
            DIFF 说明能力可运行但机制不同，例如缓存头、图片 URL
            改写或运行时元数据；GAP 表示当前路径不可用或必须改代码。导出 JSON
            后，把源基线导入目标端控制台，逐项查看检查项与观测值，再决定适配、替代还是接受差异。
          </p>
        </div>
        <div className="risk-list">
          <div className="risk-row">
            <span>源端</span>
            <strong>Vercel Production</strong>
          </div>
          <div className="risk-row">
            <span>目标端</span>
            <strong>EdgeOne Makers</strong>
          </div>
          <div className="risk-row">
            <span>判定</span>
            <strong>PASS / DIFF / GAP</strong>
          </div>
          <div className="risk-row">
            <span>证据</span>
            <strong>JSON baseline</strong>
          </div>
        </div>
      </section>
    </main>
  );
}
