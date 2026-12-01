"use client";

import { useState, type FormEvent } from "react";

export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState("demo@capability.test");
  const [password, setPassword] = useState("cap-lab");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(body.error ?? "LOGIN_FAILED");
        return;
      }
      const target = next.startsWith("/") ? next : "/protected";
      window.location.assign(target);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "NETWORK_ERROR");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
      <label style={{ display: "grid", gap: 4, fontSize: 12, color: "var(--muted)" }}>
        Email
        <input
          className="manual-notes"
          style={{ minHeight: 38, fontFamily: "var(--mono)" }}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="username"
        />
      </label>
      <label style={{ display: "grid", gap: 4, fontSize: 12, color: "var(--muted)" }}>
        Password
        <input
          className="manual-notes"
          style={{ minHeight: 38, fontFamily: "var(--mono)" }}
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
        />
      </label>
      <button className="button button-primary" type="submit" disabled={busy}>
        {busy ? "登录中…" : "登录并访问受保护页面"}
      </button>
      {error ? <p className="note">错误：{error}</p> : null}
      <p className="note">
        Demo 凭证：demo@capability.test / cap-lab。仅用于演练，不是生产认证方案。
      </p>
    </form>
  );
}
