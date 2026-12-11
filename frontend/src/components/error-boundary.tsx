"use client";

import React from "react";
import { toast } from "sonner";
import { t } from "@/lib/i18n";

/** 错误边界在根布局里，按 document.lang 取语言，避免把整个画布 store 打进公共包。 */
function currentLanguage(): "zh" | "en" {
  if (typeof document !== "undefined" && document.documentElement.lang === "en") return "en";
  return "zh";
}

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * 全局错误边界。
 * 使用固定的浅色配色而不是主题 token：崩溃时最怕“近黑底 + 近黑字”，
 * 这里必须保证在两种主题下都可读。
 */
export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  /** 崩溃时也允许用户先导出画布，避免刷新后丢失未保存内容。 */
  private exportCanvasBackup = async () => {
    const language = currentLanguage();
    try {
      const [{ createCanvasExport }, storeModule] = await Promise.all([
        import("@/lib/canvas-export"),
        import("@/lib/canvas-store"),
      ]);
      const state = storeModule.useCanvasStore.getState();
      const content = JSON.stringify(createCanvasExport({
        canvasName: state.canvasName,
        nodes: state.nodes.map(storeModule.toCanvasNodeSeed),
        edges: state.edges.map(storeModule.toCanvasEdgeSeed),
        timeline: state.timeline,
        groups: state.groups,
        ext: state.ext,
      }), null, 2);
      const blob = new Blob([content], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `godeeper-backup-${Date.now()}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(t("errorBoundaryExportDone", language));
    } catch {
      toast.error(t("errorBoundaryExportFailed", language));
    }
  };

  render() {
    if (this.state.hasError) {
      const language = currentLanguage();
      return (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "100vh",
            background: "#f7f4ec",
            color: "#1c1b1b",
            fontFamily: "system-ui, sans-serif",
            padding: "2rem",
            textAlign: "center",
          }}
        >
          <h1
            style={{
              fontSize: "1.5rem",
              marginBottom: "0.75rem",
              color: "#1c1b1b",
            }}
          >
            {t("errorBoundaryTitle", language)}
          </h1>
          <p
            style={{
              color: "#5f5b55",
              marginBottom: "1.5rem",
              maxWidth: "440px",
            }}
          >
            {t("errorBoundaryBody", language)}
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              style={{
                padding: "0.5rem 1.5rem",
                borderRadius: "8px",
                border: "none",
                background: "#2f5bd3",
                color: "#fff",
                fontSize: "0.875rem",
                cursor: "pointer",
              }}
            >
              {t("errorBoundaryReload", language)}
            </button>
            <button
              onClick={this.exportCanvasBackup}
              style={{
                padding: "0.5rem 1.5rem",
                borderRadius: "8px",
                border: "1px solid #d9d3c6",
                background: "#fffdf8",
                color: "#1c1b1b",
                fontSize: "0.875rem",
                cursor: "pointer",
              }}
            >
              {t("errorBoundaryExport", language)}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
