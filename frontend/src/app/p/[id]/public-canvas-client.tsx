"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ReactFlowProvider } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ReadOnlyCanvas } from "@/components/canvas/read-only-canvas";
import { AuthDialog } from "@/components/auth/auth-dialog";
import { api, APIError } from "@/lib/api";
import { isAuthenticated } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import type { CanvasEdgeSeed, CanvasNodeSeed } from "@/lib/types";

interface PublicCanvasView {
  canvasId: string;
  title: string;
  snapshot: { nodes?: CanvasNodeSeed[]; edges?: CanvasEdgeSeed[] } | null;
  updatedAt: string;
  commentsEnabled: boolean;
}

type LoadError = "not-found" | "server" | "network";

function toLoadError(err: unknown): LoadError {
  if (err instanceof APIError) {
    if (err.status === 404) return "not-found";
    if (err.status >= 500) return "server";
  }
  return "network";
}

function PublicCanvasInner({ id }: { id: string }) {
  const t = useT();
  const [view, setView] = useState<PublicCanvasView | null>(null);
  const [error, setError] = useState<LoadError | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [commentError, setCommentError] = useState("");
  const [commentSent, setCommentSent] = useState(false);

  useEffect(() => {
    setAuthenticated(isAuthenticated());
  }, []);

  useEffect(() => {
    let active = true;
    setError(null);
    api.getPublicCanvas(id)
      .then((data) => {
        if (active) setView(data);
      })
      .catch((err) => {
        if (active) setError(toLoadError(err));
      });
    return () => {
      active = false;
    };
  }, [id]);

  const submitComment = async () => {
    const content = draft.trim();
    if (!content || !view) return;
    setPosting(true);
    setCommentError("");
    try {
      await api.createPublicComment(view.canvasId, content);
      setDraft("");
      setCommentSent(true);
    } catch (err) {
      setCommentError(
        err instanceof APIError && err.status === 401
          ? t("publicCommentLoginRequired")
          : t("publicCommentFailed"),
      );
    } finally {
      setPosting(false);
    }
  };

  if (error) {
    const title = error === "not-found"
      ? t("publicErrorTitle")
      : error === "server"
        ? t("publicErrorServerTitle")
        : t("publicErrorNetworkTitle");
    const detail = error === "not-found"
      ? t("publicErrorNotFound")
      : error === "server"
        ? t("publicErrorServer")
        : t("publicErrorNetwork");
    const badge = error === "not-found"
      ? t("publicBadgeUnavailable")
      : error === "server"
        ? t("publicBadgeServer")
        : t("publicBadgeNetwork");

    return (
      <PublicShell title={badge}>
        <div style={cardStyle} role="alert">
          <h1 style={{ margin: 0, fontSize: 22 }}>{title}</h1>
          <p style={{ color: "#6b7280", marginTop: 8 }}>{detail}</p>
          <Link href="/" className="primary-button" style={{ textDecoration: "none", display: "inline-block" }}>
            {t("publicOpenApp")}
          </Link>
        </div>
      </PublicShell>
    );
  }

  if (!view) {
    return (
      <PublicShell title={t("publicBadgeLoading")}>
        <div style={cardStyle}>
          <p style={{ margin: 0, color: "#6b7280" }}>{t("publicLoading")}</p>
        </div>
      </PublicShell>
    );
  }

  const nodeCount = Array.isArray(view.snapshot?.nodes) ? view.snapshot!.nodes!.length : 0;
  const edgeCount = Array.isArray(view.snapshot?.edges) ? view.snapshot!.edges!.length : 0;

  return (
    <div className="public-page">
      <header
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "10px 16px",
          borderBottom: "1px solid #e5e1d8",
          background: "#fffdf9",
        }}
      >
        <div style={{ fontFamily: "monospace", fontWeight: 700 }} aria-hidden="true">GD</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ fontSize: 15, fontWeight: 600, margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {view.title || t("publicUntitled")}
          </h1>
          <div style={{ fontSize: 12, color: "#6b7280" }}>
            {t("publicBadge")} · {nodeCount} {t("publicNodes")} · {edgeCount} {t("publicLinks")}
          </div>
        </div>
        <Link href="/" className="primary-button" style={{ textDecoration: "none" }}>
          {t("publicOpenApp")}
        </Link>
      </header>

      <ReadOnlyCanvas snapshot={view.snapshot}>
        {view.commentsEnabled ? (
          <>
            <h2 style={{ margin: 0, fontSize: 15 }}>{t("publicCommentsTitle")}</h2>
            <p style={{ margin: 0, fontSize: 12, color: "#6b7280" }}>
              {t("publicCommentsHint")}
            </p>

            {!authenticated ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <button className="primary-button" onClick={() => setAuthOpen(true)}>
                  {t("publicLoginToComment")}
                </button>
                <Link href="/" style={{ fontSize: 12, color: "#6b7280", textDecoration: "none" }}>
                  {t("publicBrowseFirst")}
                </Link>
              </div>
            ) : commentSent ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <p style={{ margin: 0, fontSize: 13, color: "#107c58" }}>
                  {t("publicCommentSent")}
                </p>
                <button
                  className="ghost-button small"
                  onClick={() => setCommentSent(false)}
                >
                  {t("publicWriteAnother")}
                </button>
              </div>
            ) : (
              <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
                <textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={t("publicCommentPlaceholder")}
                  rows={4}
                  maxLength={2000}
                  aria-label={t("publicCommentPlaceholder")}
                  style={{
                    width: "100%",
                    resize: "vertical",
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: "1px solid #e5e1d8",
                    fontFamily: "inherit",
                    fontSize: 13,
                  }}
                />
                {commentError ? <span role="alert" style={{ color: "#ba1a1a", fontSize: 12 }}>{commentError}</span> : null}
                <button
                  className="primary-button"
                  onClick={() => void submitComment()}
                  disabled={posting || !draft.trim()}
                >
                  {posting ? t("publicSending") : t("publicSend")}
                </button>
              </div>
            )}
          </>
        ) : null}
      </ReadOnlyCanvas>

      <AuthDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        onSuccess={() => setAuthenticated(true)}
      />
    </div>
  );
}

const cardStyle = {
  background: "#fffdf9",
  border: "1px solid #e5e1d8",
  borderRadius: 10,
  padding: "24px 28px",
  maxWidth: 480,
  display: "flex",
  flexDirection: "column" as const,
  alignItems: "flex-start",
  gap: 8,
};

function PublicShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100dvh", background: "#f5f3ee", display: "grid", placeItems: "center", padding: 24 }}>
      <div>
        <div style={{ fontSize: 12, letterSpacing: "0.08em", color: "#6b7280", marginBottom: 10, textAlign: "center" }}>
          GODEEPER · {title}
        </div>
        {children}
      </div>
    </div>
  );
}

export function PublicCanvasClient({ id }: { id: string }) {
  return (
    <ReactFlowProvider>
      <PublicCanvasInner id={id} />
    </ReactFlowProvider>
  );
}
