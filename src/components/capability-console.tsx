"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AUTO_CAPABILITIES,
  CAPABILITIES,
  MANUAL_CAPABILITIES,
} from "@/lib/capability-catalog";
import {
  CATEGORY_META,
  type BaselineFile,
  type Capability,
  type CapabilityCategory,
  type ManualState,
  type ProbeResult,
  type ProbeStatus,
  type RuntimeIdentity,
} from "@/lib/capability-types";
import { runProbe } from "@/lib/probes";

type UiStatus = ProbeStatus | "idle" | "running";
type View = "cards" | "report";

const CATEGORY_ORDER: CapabilityCategory[] = [
  "delivery",
  "rendering",
  "functions",
  "edge",
  "cache",
  "data",
  "security",
  "platform",
  "observability",
];

const STATUS_LABEL: Record<UiStatus, string> = {
  idle: "IDLE",
  running: "RUNNING",
  pass: "PASS",
  diff: "DIFF",
  gap: "GAP",
  skip: "SKIP",
  error: "ERROR",
};

const STATUS_TONE: Record<UiStatus, string> = {
  idle: "idle",
  running: "running",
  pass: "pass",
  diff: "diff",
  gap: "gap",
  skip: "skip",
  error: "error",
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatStamp(value: string | null) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString("zh-CN", { hour12: false });
  } catch {
    return value;
  }
}

function slug(value: string) {
  return value.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 60);
}

function StatusBadge({ status }: { status: UiStatus }) {
  return (
    <span className={`status-badge status-${STATUS_TONE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

function IdentityCard({ identity }: { identity: RuntimeIdentity }) {
  const items: Array<[string, string | null]> = [
    ["platform", identity.platform],
    ["environment", identity.environment],
    ["region", identity.region],
    ["deployment", identity.deploymentId],
    ["commit", identity.commit ? identity.commit.slice(0, 12) : null],
    ["node", identity.node],
    ["host", identity.host],
    ["label", identity.label],
    ["instrumentation", identity.instrumentationLoadedAt ? formatStamp(identity.instrumentationLoadedAt) : null],
    ["captured", formatStamp(identity.capturedAt)],
  ];

  return (
    <aside className="identity-card">
      <div className="identity-head">
        <h2>Deployment Identity</h2>
        <span className="platform-pill">
          {identity.platform === "vercel" ? "VERCEL" : "OTHER PLATFORM"}
        </span>
      </div>
      <div className="identity-grid">
        {items.map(([key, value]) => (
          <div className="identity-item" key={key}>
            <span>{key}</span>
            <strong>{value || "—"}</strong>
          </div>
        ))}
      </div>
    </aside>
  );
}

function CheckList({ result }: { result: ProbeResult }) {
  if (result.checks.length === 0) return null;
  return (
    <div className="check-list">
      {result.checks.map((item) => {
        const tone = item.ok ? "ok" : item.required ? "fail" : "optional-fail";
        return (
          <div className="check-row" key={`${result.id}-${item.name}`}>
            <span className={`check-dot ${tone}`} />
            <div>
              <div className="check-name">
                {item.name}
                {!item.required ? (
                  <span className="check-optional">optional</span>
                ) : null}
              </div>
              <div className="check-meta">
                预期 {item.expected} · 实际 {item.actual}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function CapabilityCard({
  capability,
  result,
  manual,
  baselineStatus,
  running,
  expanded,
  onRun,
  onToggleExpand,
  onToggleManual,
  onNote,
}: {
  capability: Capability;
  result?: ProbeResult;
  manual?: ManualState;
  baselineStatus?: ProbeStatus;
  running: boolean;
  expanded: boolean;
  onRun: () => void;
  onToggleExpand: () => void;
  onToggleManual: () => void;
  onNote: (notes: string) => void;
}) {
  const status: UiStatus = running
    ? "running"
    : capability.kind === "auto"
      ? (result?.status ?? "idle")
      : manual?.verified
        ? "pass"
        : "idle";

  return (
    <article className="cap-card" data-status={status}>
      <div className="cap-head">
        <span className="cap-id">{capability.id}</span>
        <span className="cap-cat">{CATEGORY_META[capability.category].short}</span>
        <StatusBadge status={status} />
      </div>
      <h3 className="cap-name">{capability.name}</h3>
      <p className="cap-primitive">{capability.primitive}</p>
      <p className="cap-summary">{capability.summary}</p>
      <p className="cap-expectation">
        <strong>Vercel 预期：</strong>
        {capability.expectation}
      </p>
      <p className="cap-note">
        <strong>迁移关注：</strong>
        {capability.targetNote}
      </p>

      {capability.kind === "manual" ? (
        <div className="manual-controls">
          {capability.manualSteps?.length ? (
            <ol className="manual-steps">
              {capability.manualSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          ) : null}
          <label className="manual-check">
            <input
              type="checkbox"
              checked={manual?.verified ?? false}
              onChange={onToggleManual}
            />
            已在两侧控制台核对
          </label>
          <textarea
            className="manual-notes"
            placeholder="记录证据链接、截图位置或差异备注…"
            value={manual?.notes ?? ""}
            onChange={(event) => onNote(event.target.value)}
          />
        </div>
      ) : null}

      {result ? <p className="cap-summary-line">{result.summary}</p> : null}
      {result?.error ? (
        <p className="cap-summary-line">异常：{result.error}</p>
      ) : null}

      <div className="cap-footer">
        {capability.kind === "auto" ? (
          <button
            className="run-button"
            type="button"
            disabled={running}
            onClick={onRun}
          >
            {running ? "运行中…" : result ? "重新运行" : "运行探针"}
          </button>
        ) : (
          <span className="run-meta">
            {manual?.verified ? "手动项已核对" : "手动项待核对"}
          </span>
        )}
        {result ? (
          <span className="run-meta">
            {result.durationMs}ms · {formatStamp(result.at).split(" ")[1] ?? ""}
          </span>
        ) : null}
        {baselineStatus ? (
          <span className="run-meta">基线 {STATUS_LABEL[baselineStatus]}</span>
        ) : null}
        {capability.kind === "auto" && result ? (
          <button
            className="details-toggle"
            type="button"
            onClick={onToggleExpand}
          >
            {expanded ? "收起" : "详情"}
          </button>
        ) : null}
      </div>

      {expanded && result ? (
        <>
          <CheckList result={result} />
          {result.observations ? (
            <pre className="observations">
              {JSON.stringify(result.observations, null, 2)}
            </pre>
          ) : null}
        </>
      ) : null}
    </article>
  );
}

export function CapabilityConsole({ identity }: { identity: RuntimeIdentity }) {
  const [results, setResults] = useState<Record<string, ProbeResult>>({});
  const [manual, setManual] = useState<Record<string, ManualState>>({});
  const [running, setRunning] = useState<Record<string, boolean>>({});
  const [runningAll, setRunningAll] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CapabilityCategory | "all">("all");
  const [statusFilter, setStatusFilter] = useState<UiStatus | "all">("all");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [baseline, setBaseline] = useState<BaselineFile | null>(null);
  const [view, setView] = useState<View>("cards");
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const storageKey = useMemo(
    () =>
      `capability-lab:v1:${slug(
        identity.label ?? identity.host ?? "local",
      )}`,
    [identity.label, identity.host],
  );

  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored) as {
          results?: Record<string, ProbeResult>;
          manual?: Record<string, ManualState>;
        };
        if (parsed.results) setResults(parsed.results);
        if (parsed.manual) setManual(parsed.manual);
      }
      const storedBaseline = localStorage.getItem(`${storageKey}:baseline`);
      if (storedBaseline) {
        setBaseline(JSON.parse(storedBaseline) as BaselineFile);
      }
    } catch {
      // Local persistence is a convenience; the console still works without it.
    }
    setHydrated(true);
  }, [storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ results, manual }));
    } catch {
      // Storage can be unavailable in private windows.
    }
  }, [hydrated, storageKey, results, manual]);

  const visibleCapabilities = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return CAPABILITIES.filter((capability) => {
      if (category !== "all" && capability.category !== category) return false;
      if (
        needle &&
        !`${capability.id} ${capability.name} ${capability.primitive} ${capability.summary}`
          .toLowerCase()
          .includes(needle)
      ) {
        return false;
      }
      if (statusFilter !== "all") {
        const status: UiStatus =
          capability.kind === "manual"
            ? manual[capability.id]?.verified
              ? "pass"
              : "idle"
            : (results[capability.id]?.status ?? "idle");
        if (status !== statusFilter) return false;
      }
      return true;
    });
  }, [category, manual, results, search, statusFilter]);

  const grouped = useMemo(() => {
    return CATEGORY_ORDER.map((key) => ({
      key,
      meta: CATEGORY_META[key],
      items: visibleCapabilities.filter((item) => item.category === key),
    })).filter((group) => group.items.length > 0);
  }, [visibleCapabilities]);

  const counts = useMemo(() => {
    const base: Record<UiStatus, number> = {
      idle: 0,
      running: 0,
      pass: 0,
      diff: 0,
      gap: 0,
      skip: 0,
      error: 0,
    };
    for (const capability of CAPABILITIES) {
      if (capability.kind === "manual") {
        if (manual[capability.id]?.verified) base.pass += 1;
        else base.idle += 1;
        continue;
      }
      base[results[capability.id]?.status ?? "idle"] += 1;
    }
    return base;
  }, [manual, results]);

  const baselineStats = useMemo(() => {
    if (!baseline) return null;
    let same = 0;
    let changed = 0;
    let missing = 0;
    for (const capability of AUTO_CAPABILITIES) {
      const before = baseline.results[capability.id]?.status;
      const after = results[capability.id]?.status;
      if (!before || !after) missing += 1;
      else if (before === after) same += 1;
      else changed += 1;
    }
    return { same, changed, missing };
  }, [baseline, results]);

  const completed =
    AUTO_CAPABILITIES.filter((capability) => results[capability.id]).length +
    MANUAL_CAPABILITIES.filter((capability) => manual[capability.id]?.verified)
      .length;
  const progressPercent = Math.round((completed / CAPABILITIES.length) * 100);

  async function execute(capability: Capability) {
    if (capability.kind !== "auto" || running[capability.id]) return;
    setRunning((previous) => ({ ...previous, [capability.id]: true }));
    try {
      const result = await runProbe(capability.id);
      setResults((previous) => ({ ...previous, [capability.id]: result }));
    } finally {
      setRunning((previous) => ({ ...previous, [capability.id]: false }));
    }
  }

  async function runAll() {
    if (runningAll) return;
    setRunningAll(true);
    setProgress({ done: 0, total: AUTO_CAPABILITIES.length });
    for (let index = 0; index < AUTO_CAPABILITIES.length; index += 1) {
      const capability = AUTO_CAPABILITIES[index];
      await execute(capability);
      setProgress({ done: index + 1, total: AUTO_CAPABILITIES.length });
      await sleep(40);
    }
    setRunningAll(false);
  }

  async function runVisible() {
    if (runningAll) return;
    const targets = AUTO_CAPABILITIES.filter((capability) => {
      const needle = search.trim().toLowerCase();
      if (category !== "all" && capability.category !== category) return false;
      if (
        needle &&
        !`${capability.id} ${capability.name} ${capability.primitive} ${capability.summary}`
          .toLowerCase()
          .includes(needle)
      ) {
        return false;
      }
      return true;
    });
    setRunningAll(true);
    setProgress({ done: 0, total: targets.length });
    for (let index = 0; index < targets.length; index += 1) {
      await execute(targets[index]);
      setProgress({ done: index + 1, total: targets.length });
      await sleep(40);
    }
    setRunningAll(false);
  }

  function snapshot(): BaselineFile {
    return {
      schemaVersion: "capability-lab/v1",
      app: "vercel-capability-lab",
      capturedAt: new Date().toISOString(),
      identity,
      results,
      manual,
    };
  }

  function download() {
    const payload = snapshot();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `capability-baseline-${slug(
      identity.label ?? identity.host ?? "lab",
    )}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setNotice("基线 JSON 已导出");
  }

  async function copyJson() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(snapshot(), null, 2));
      setNotice("基线 JSON 已复制");
    } catch {
      setNotice("复制失败；请使用导出 JSON");
    }
  }

  async function copyMarkdown() {
    const rows = CAPABILITIES.map((capability) => {
      const status: UiStatus =
        capability.kind === "manual"
          ? manual[capability.id]?.verified
            ? "pass"
            : "idle"
          : (results[capability.id]?.status ?? "idle");
      const result = results[capability.id];
      return `| ${capability.id} | ${capability.name} | ${STATUS_LABEL[status]} | ${result?.durationMs ?? "-"} | ${(result?.summary ?? (capability.kind === "manual" ? (manual[capability.id]?.notes || "manual") : "-")).replace(/\|/g, "\\|")} |`;
    });
    const markdown = [
      `# Vercel Capability Lab — ${identity.label ?? identity.host ?? "local"}`,
      "",
      `- Captured: ${new Date().toISOString()}`,
      `- Platform: ${identity.platform}`,
      `- Environment: ${identity.environment}`,
      `- Region: ${identity.region ?? "—"}`,
      `- Deployment: ${identity.deploymentId ?? "—"}`,
      `- Commit: ${identity.commit ?? "—"}`,
      `- Host: ${identity.host ?? "—"}`,
      "",
      "| ID | Capability | Status | ms | Summary |",
      "| --- | --- | --- | --- | --- |",
      ...rows,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(markdown);
      setNotice("Markdown 报告已复制");
    } catch {
      setNotice("复制失败；浏览器可能禁止了剪贴板");
    }
  }

  function importBaseline(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as BaselineFile;
        if (!parsed.results || typeof parsed.results !== "object") {
          throw new Error("missing results");
        }
        setBaseline(parsed);
        localStorage.setItem(`${storageKey}:baseline`, JSON.stringify(parsed));
        setNotice(
          `已载入基线：${parsed.identity?.label ?? parsed.identity?.host ?? "unknown"} (${parsed.capturedAt})`,
        );
      } catch {
        setNotice("基线文件无法解析");
      }
    };
    reader.readAsText(file);
  }

  function toggleManual(capability: Capability) {
    setManual((previous) => {
      const current = previous[capability.id] ?? {
        verified: false,
        notes: "",
      };
      return {
        ...previous,
        [capability.id]: { ...current, verified: !current.verified },
      };
    });
  }

  function updateNote(capability: Capability, notes: string) {
    setManual((previous) => ({
      ...previous,
      [capability.id]: {
        verified: previous[capability.id]?.verified ?? false,
        notes,
      },
    }));
  }

  return (
    <main className="shell console-shell">
      <section className="console-hero">
        <div>
          <p className="eyebrow">VERCEL CAPABILITY CONSOLE · EDGEONE MIGRATION</p>
          <h1 className="console-title">
            一次部署，
            <span className="gradient-text">跑遍能力面</span>。
          </h1>
          <p className="console-copy">
            每张卡片对应一个可观察的 Vercel 能力：点击“运行探针”会从当前浏览器发起真实请求，
            记录状态、响应头、分块、缓存与平台元数据。先在 Vercel 跑出源基线，导出 JSON；
            再用同一份代码在 EdgeOne Makers 跑目标基线，导入对比即可得到逐项 PASS / DIFF / GAP。
          </p>
        </div>
        <IdentityCard identity={identity} />
      </section>

      <div className="toolbar">
        <button
          className="button button-primary"
          type="button"
          onClick={runAll}
          disabled={runningAll}
        >
          {runningAll
            ? `运行中 ${progress.done}/${progress.total}`
            : `运行全部自动探针 (${AUTO_CAPABILITIES.length})`}
        </button>
        <button
          className="button"
          type="button"
          onClick={runVisible}
          disabled={runningAll}
        >
          运行当前筛选
        </button>
        <button className="button" type="button" onClick={download}>
          导出基线 JSON
        </button>
        <button className="button" type="button" onClick={copyJson}>
          复制 JSON
        </button>
        <button
          className="button"
          type="button"
          onClick={() => fileRef.current?.click()}
        >
          导入基线
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) importBaseline(file);
            event.target.value = "";
          }}
        />
        <button className="button" type="button" onClick={copyMarkdown}>
          复制 Markdown
        </button>
        <span className="spacer" />
        <div className="segmented" role="group" aria-label="视图">
          <button
            className="chip"
            data-active={view === "cards"}
            type="button"
            onClick={() => setView("cards")}
          >
            卡片
          </button>
          <button
            className="chip"
            data-active={view === "report"}
            type="button"
            onClick={() => setView("report")}
          >
            报告
          </button>
        </div>
        <span className="toolbar-note">
          {MANUAL_CAPABILITIES.length} manual · {AUTO_CAPABILITIES.length} auto
        </span>
      </div>

      {notice ? <div className="baseline-banner">{notice}</div> : null}

      <div className="summary-grid">
        {(
          [
            ["pass", counts.pass, "PASS"],
            ["diff", counts.diff, "DIFF"],
            ["gap", counts.gap, "GAP"],
            ["skip", counts.skip, "SKIP"],
            ["error", counts.error, "ERROR"],
            ["idle", counts.idle, "未运行"],
          ] as Array<[string, number, string]>
        ).map(([tone, value, label]) => (
          <div className="summary-card" data-tone={tone} key={tone}>
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div className="progress-track" aria-label="进度">
        <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
      </div>

      {baseline && baselineStats ? (
        <div className="baseline-banner">
          <strong>BASELINE</strong>
          <span>
            {baseline.identity?.label ?? baseline.identity?.host ?? "unknown"} ·{" "}
            {formatStamp(baseline.capturedAt)}
          </span>
          <span>
            相同 {baselineStats.same} · 变化 {baselineStats.changed} · 缺失{" "}
            {baselineStats.missing}
          </span>
          <button
            className="chip"
            type="button"
            onClick={() => {
              setBaseline(null);
              localStorage.removeItem(`${storageKey}:baseline`);
            }}
          >
            移除基线
          </button>
        </div>
      ) : null}

      <div className="filter-bar">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="搜索能力、路由、Vercel 原语…"
          aria-label="搜索能力"
        />
        <button
          className="chip"
          data-active={category === "all"}
          type="button"
          onClick={() => setCategory("all")}
        >
          全部
        </button>
        {CATEGORY_ORDER.map((key) => {
          const group = CATEGORY_META[key];
          return (
            <button
              className="chip"
              data-active={category === key}
              key={key}
              type="button"
              onClick={() => setCategory(key)}
            >
              {group.label}
            </button>
          );
        })}
      </div>

      <div className="filter-bar">
        <span className="toolbar-note">状态</span>
        {(
          ["all", "pass", "diff", "gap", "skip", "error", "idle"] as Array<
            UiStatus | "all"
          >
        ).map((status) => (
          <button
            className="chip"
            data-active={statusFilter === status}
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
          >
            {status === "all" ? "全部" : STATUS_LABEL[status]}
          </button>
        ))}
        <span className="spacer" />
        <span className="toolbar-note">
          {visibleCapabilities.length} / {CAPABILITIES.length} 项可见
        </span>
      </div>

      {view === "cards" ? (
        grouped.length === 0 ? (
          <div className="panel">没有匹配的能力项。清空筛选后重试。</div>
        ) : (
          grouped.map((group) => (
            <section key={group.key}>
              <div className="category-heading">
                <h2>{group.meta.label}</h2>
                <span>
                  {group.meta.short} · {group.items.length}
                </span>
              </div>
              <div className="cap-grid">
                {group.items.map((capability) => (
                  <CapabilityCard
                    key={capability.id}
                    capability={capability}
                    result={results[capability.id]}
                    manual={manual[capability.id]}
                    baselineStatus={baseline?.results[capability.id]?.status}
                    running={Boolean(running[capability.id]) || runningAll}
                    expanded={Boolean(expanded[capability.id])}
                    onRun={() => execute(capability)}
                    onToggleExpand={() =>
                      setExpanded((previous) => ({
                        ...previous,
                        [capability.id]: !previous[capability.id],
                      }))
                    }
                    onToggleManual={() => toggleManual(capability)}
                    onNote={(notes) => updateNote(capability, notes)}
                  />
                ))}
              </div>
            </section>
          ))
        )
      ) : (
        <div className="report-panel">
          <table className="report-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>能力</th>
                <th>状态</th>
                <th>耗时</th>
                <th>摘要</th>
                <th>基线</th>
              </tr>
            </thead>
            <tbody>
              {visibleCapabilities.map((capability) => {
                const result = results[capability.id];
                const status: UiStatus =
                  capability.kind === "manual"
                    ? manual[capability.id]?.verified
                      ? "pass"
                      : "idle"
                    : (result?.status ?? "idle");
                return (
                  <tr key={capability.id}>
                    <td>
                      <code>{capability.id}</code>
                    </td>
                    <td>{capability.name}</td>
                    <td>
                      <StatusBadge status={status} />
                    </td>
                    <td>{result ? `${result.durationMs}ms` : "—"}</td>
                    <td>
                      {result?.summary ??
                        (capability.kind === "manual"
                          ? manual[capability.id]?.notes || "手动核对项"
                          : "尚未运行")}
                    </td>
                    <td>
                      {baseline?.results[capability.id]?.status
                        ? STATUS_LABEL[baseline.results[capability.id].status]
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="note" style={{ marginTop: 18 }}>
        结果只保存在当前浏览器的 localStorage，不会上传到任何服务器。导出 JSON
        后可在另一个部署上导入，作为源/目标对比基线。Secret
        值不会出现在结果中。
      </p>
    </main>
  );
}
