"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { hasActiveAuthSession, updatePassword } from "@/lib/auth";
import { useT } from "@/lib/i18n";

type ReadyState = "checking" | "ready" | "invalid";

export default function ResetPasswordPage() {
  const t = useT();
  const [ready, setReady] = useState<ReadyState>("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;
    // Supabase 客户端会在加载时解析 URL 中的恢复令牌；稍等再检查会话，避免竞争。
    const timer = window.setTimeout(() => {
      hasActiveAuthSession()
        .then((ok) => {
          if (active) setReady(ok ? "ready" : "invalid");
        })
        .catch(() => {
          if (active) setReady("invalid");
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError(t("authPasswordTooShort"));
      return;
    }
    if (password !== confirm) {
      setError(t("authPasswordMismatch"));
      return;
    }
    setSaving(true);
    try {
      await updatePassword(password);
      setDone(true);
    } catch (err: any) {
      const msg = String(err?.message ?? "");
      if (/rate limit|too many/i.test(msg)) setError(t("authRateLimited"));
      else if (/weak|password should be|too short/i.test(msg)) setError(t("authPasswordTooShort"));
      else if (/email service|AUTH_EMAIL_UNAVAILABLE/i.test(msg)) setError(t("authEmailUnavailable"));
      else setError(msg || t("authFailed"));
    } finally {
      setSaving(false);
    }
  };

  const shell = (children: React.ReactNode) => (
    <div
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        background: "#f5f3ee",
        padding: 24,
      }}
    >
      <div
        style={{
          width: "min(420px, 100%)",
          background: "#fffdf9",
          border: "1px solid #e5e1d8",
          borderRadius: 14,
          padding: "28px 26px",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div style={{ fontSize: 12, letterSpacing: "0.08em", color: "#6b7280" }}>GODEEPER</div>
        <h1 style={{ margin: 0, fontSize: 22 }}>{t("authResetTitle")}</h1>
        {children}
      </div>
    </div>
  );

  if (done) {
    return shell(
      <>
        <p style={{ margin: 0, color: "#107c58" }} role="status">{t("authResetSuccess")}</p>
        <Link href="/" className="primary-button" style={{ textDecoration: "none", textAlign: "center" }}>
          {t("publicOpenApp")}
        </Link>
      </>,
    );
  }

  if (ready === "invalid") {
    return shell(
      <>
        <p style={{ margin: 0, color: "#6b7280" }} role="alert">{t("authResetInvalid")}</p>
        <Link href="/" className="primary-button" style={{ textDecoration: "none", textAlign: "center" }}>
          {t("authBackToLogin")}
        </Link>
      </>,
    );
  }

  if (ready === "checking") {
    return shell(<p style={{ margin: 0, color: "#6b7280" }}>{t("publicLoading")}</p>);
  }

  return shell(
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <label htmlFor="reset-password" style={{ fontSize: 13 }}>{t("authNewPassword")}</label>
      <input
        id="reset-password"
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        required
        minLength={8}
        autoComplete="new-password"
        style={{ padding: "9px 11px", borderRadius: 8, border: "1px solid #d9d3c6", fontSize: 14 }}
      />
      <label htmlFor="reset-password-confirm" style={{ fontSize: 13 }}>{t("authConfirmPassword")}</label>
      <input
        id="reset-password-confirm"
        type="password"
        value={confirm}
        onChange={(event) => setConfirm(event.target.value)}
        required
        minLength={8}
        autoComplete="new-password"
        style={{ padding: "9px 11px", borderRadius: 8, border: "1px solid #d9d3c6", fontSize: 14 }}
      />
      {error ? <p style={{ margin: 0, color: "#ba1a1a", fontSize: 13 }} role="alert">{error}</p> : null}
      <button type="submit" className="primary-button" disabled={saving}>
        {saving ? t("authSending") : t("authResetSubmit")}
      </button>
    </form>,
  );
}
