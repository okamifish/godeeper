"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Icons } from "@/components/icons";
import * as auth from "@/lib/auth";
import { useCanvasStore } from "@/lib/canvas-store";
import { useT } from "@/lib/i18n";

interface AuthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

type Mode = "login" | "register" | "reset";

function isEmailNotConfirmed(message: string): boolean {
  return /email not confirmed|email_not_confirmed|not verified/i.test(message);
}

export function AuthDialog({ open, onOpenChange, onSuccess }: AuthDialogProps) {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resending, setResending] = useState(false);
  const t = useT();

  /** 把 Supabase 的英文错误转成可执行提示，避免直接抛给用户。 */
  const mapAuthError = (message: string): string => {
    const msg = message.toLowerCase();
    if (msg.includes("invalid login credentials")) return t("authInvalidCredentials");
    if (isEmailNotConfirmed(message)) return t("authEmailNotConfirmed");
    if (msg.includes("already registered") || msg.includes("user already exists")) return t("authAlreadyRegistered");
    if (msg.includes("password should be") || msg.includes("password is too short") || msg.includes("weak password")) {
      return t("authPasswordTooShort");
    }
    if (msg.includes("rate limit") || msg.includes("too many") || msg.includes("for security purposes")) {
      return t("authRateLimited");
    }
    if (msg.includes("invalid email") || msg.includes("unable to validate email")) return t("authInvalidEmail");
    if (msg.includes(auth.AUTH_EMAIL_UNAVAILABLE.toLowerCase())) return t("authEmailUnavailable");
    return message || t("authFailed");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setNeedsVerification(false);
    setLoading(true);

    try {
      if (mode === "register") {
        try {
          await auth.register(email, password, displayName || undefined);
          const user = auth.getUser();
          if (user?.displayName) {
            useCanvasStore.getState().setUserName(user.displayName);
          }
          onSuccess?.();
          onOpenChange(false);
          resetForm();
        } catch (err: any) {
          // 部署方开启邮箱确认时，注册接口不会直接建立会话，此时退回登录并提示验证。
          if (isEmailNotConfirmed(err?.message || "")) {
            setInfo(t("authVerifyHint"));
            setMode("login");
            setPassword("");
          } else {
            throw err;
          }
        }
      } else if (mode === "reset") {
        await auth.requestPasswordReset(email);
        // 不暴露邮箱是否存在：统一提示“如果账号存在，邮件已发送”。
        setInfo(t("authResetSent"));
      } else {
        await auth.login(email, password);
        const user = auth.getUser();
        if (user?.displayName) {
          useCanvasStore.getState().setUserName(user.displayName);
        }
        onSuccess?.();
        onOpenChange(false);
        resetForm();
      }
    } catch (err: any) {
      const msg = err?.message || "Authentication failed";
      setError(mapAuthError(msg));
      setNeedsVerification(isEmailNotConfirmed(msg) && mode === "login");
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!email.trim()) {
      setError(t("authEmailRequired"));
      return;
    }
    setResending(true);
    setError("");
    setInfo("");
    try {
      await auth.resendVerificationEmail(email.trim());
      setInfo(t("authResendSent"));
      setNeedsVerification(false);
    } catch (err: any) {
      setError(mapAuthError(err?.message || "Authentication failed"));
    } finally {
      setResending(false);
    }
  };

  const resetForm = () => {
    setEmail("");
    setPassword("");
    setDisplayName("");
    setError("");
    setInfo("");
    setNeedsVerification(false);
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setPassword("");
    setError("");
    setInfo("");
    setNeedsVerification(false);
  };

  const title = mode === "reset"
    ? t("authResetTitle")
    : t("authTitle");
  const description = mode === "reset"
    ? t("authResetSubtitle")
    : t("authSubtitle");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="auth-dialog-content" showCloseButton>
        <DialogHeader>
          <DialogTitle className="auth-dialog-title">{title}</DialogTitle>
          <DialogDescription className="auth-dialog-desc">
            {description}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="auth-form" autoComplete="off">
          {/* Honeypot to absorb browser autofill */}
          <input type="text" style={{ display: "none" }} tabIndex={-1} autoComplete="username" />
          <input type="password" style={{ display: "none" }} tabIndex={-1} autoComplete="current-password" />
          {mode === "register" && (
            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-display-name">{t("authDisplayName")}</label>
              <input
                id="auth-display-name"
                className="auth-input"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                autoComplete="nickname"
                data-1p-ignore
                data-lpignore="true"
              />
            </div>
          )}
          <div className="auth-field">
            <label className="auth-label" htmlFor="auth-email">{t("authEmail")}</label>
            <input
              id="auth-email"
              className="auth-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              data-1p-ignore
              data-lpignore="true"
            />
          </div>
          {mode !== "reset" && (
            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-password">{t("authPassword")}</label>
              <input
                id="auth-password"
                className="auth-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                data-1p-ignore
                data-lpignore="true"
              />
            </div>
          )}

          {error && <p className="auth-error" role="alert">{error}</p>}
          {needsVerification && (
            <button
              type="button"
              className="ghost-button small"
              onClick={() => void handleResendVerification()}
              disabled={resending}
            >
              {resending ? t("authSending") : t("authResendVerification")}
            </button>
          )}
          {info && <p className="auth-info" role="status">{info}</p>}

          <Button
            type="submit"
            disabled={loading}
            className="auth-submit-btn"
          >
            {loading ? (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Icons.spinner className="spinner" style={{ width: 16, height: 16 }} />
                {mode === "reset" ? t("authSending") : t("authSignIn")}...
              </span>
            ) : mode === "reset" ? t("authSendReset") : mode === "login" ? t("authSignIn") : t("authSignUp")}
          </Button>

          {mode === "register" && (
            <p className="auth-legal">
              {t("authLegalPrefix")}{" "}
              <Link href="/terms" target="_blank" rel="noreferrer">{t("authTerms")}</Link>
              {t("authLegalAnd")}
              <Link href="/privacy" target="_blank" rel="noreferrer">{t("authPrivacy")}</Link>
            </p>
          )}

          {mode === "login" && (
            <button
              type="button"
              className="auth-switch"
              onClick={() => switchMode("reset")}
            >
              {t("authForgotPassword")}
            </button>
          )}

          <button
            type="button"
            className="auth-switch"
            onClick={() => switchMode(mode === "login" ? "register" : "login")}
          >
            {mode === "reset"
              ? <span className="auth-switch-link">{t("authBackToLogin")}</span>
              : mode === "login"
                ? <>{t("authNoAccount")} <span className="auth-switch-link">{t("authGoSignUp")}</span></>
                : <>{t("authHasAccount")} <span className="auth-switch-link">{t("authGoSignIn")}</span></>
            }
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
