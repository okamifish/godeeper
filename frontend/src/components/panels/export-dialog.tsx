"use client";

import { useCallback, useMemo, useState } from "react";
import { useReactFlow } from "@xyflow/react";
import { useCanvasStore, toCanvasEdgeSeed, toCanvasNodeSeed } from "@/lib/canvas-store";
import { createCanvasExport } from "@/lib/canvas-export";
import {
  buildStructuredReport,
  type ReportAuthorLabel,
} from "@/lib/structured-report";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useT, t as i18nT } from "@/lib/i18n";
import { toast } from "sonner";
import { useRevealNode } from "@/hooks/use-reveal-node";
import { ExportExtra } from "@/extensions";

function downloadFile(content: string, filename: string, type: string): string {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // 立即 revoke 会让部分浏览器的下载被取消，延后释放
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return filename;
}

const PREVIEW_TASK_LIMIT = 8;

export function ExportDialog() {
  const exportOpen = useCanvasStore((s) => s.exportOpen);
  const setExportOpen = useCanvasStore((s) => s.setExportOpen);
  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const timeline = useCanvasStore((s) => s.timeline);
  const groups = useCanvasStore((s) => s.groups);
  const ext = useCanvasStore((s) => s.ext);
  const canvasName = useCanvasStore((s) => s.canvasName);
  const language = useCanvasStore((s) => s.language);
  const selectedNodeId = useCanvasStore((s) => s.selectedNodeId);
  const selectedNodeIds = useCanvasStore((s) => s.selectedNodeIds);
  const selectNode = useCanvasStore((s) => s.selectNode);
  const { getViewport } = useReactFlow();
  const revealNode = useRevealNode();
  const t = useT();
  const [scopeMode, setScopeMode] = useState<"all" | "branch" | "selected" | "lasso">("all");
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [showAllTasks, setShowAllTasks] = useState(false);
  const [detail, setDetail] = useState<"full" | "summary">("full");

  const hasNodes = nodes.length > 0;

  const branchRootId = useMemo(
    () => (selectedNodeId && nodes.some((node) => node.id === selectedNodeId) ? selectedNodeId : undefined),
    [nodes, selectedNodeId],
  );

  const lassoNodeIds = useMemo(
    () => selectedNodeIds.filter((id) => nodes.some((node) => node.id === id)),
    [nodes, selectedNodeIds],
  );

  const lassoTaskIds = useMemo(
    () => lassoNodeIds.filter((id) => {
      const node = nodes.find((item) => item.id === id);
      return node?.data.kind === "task" || node?.data.kind === "inspire";
    }),
    [lassoNodeIds, nodes],
  );

  const report = useMemo(
    () =>
      buildStructuredReport(nodes, edges, {
        title: canvasName,
        locale: language,
        rootNodeId: scopeMode === "branch" ? branchRootId : undefined,
        rootTaskIds: scopeMode === "selected"
          ? Array.from(selectedTaskIds)
          : scopeMode === "lasso"
            ? lassoTaskIds
            : undefined,
        detail,
      }),
    [nodes, edges, canvasName, language, scopeMode, branchRootId, selectedTaskIds, lassoTaskIds, detail],
  );

  const visibleTasks = showAllTasks ? report.tasks : report.tasks.slice(0, PREVIEW_TASK_LIMIT);

  const evidenceCount = useMemo(
    () => report.tasks.reduce((sum, task) => sum + task.evidence.length, 0),
    [report],
  );
  const resultCount = useMemo(
    () => report.tasks.reduce((sum, task) => sum + task.results.length, 0),
    [report],
  );

  const authorText = (author: ReportAuthorLabel) => {
    if (author === "user") return t("authorUser");
    if (author === "aiEdited") return t("authorAiEdited");
    return t("authorAi");
  };

  const safeName = canvasName.trim().replace(/[\\/:*?"<>|]+/g, "-").slice(0, 60) || "canvas";

  const handleJumpToNode = useCallback((nodeId: string) => {
    selectNode(nodeId);
    setExportOpen(false);
    // 弹窗关闭后画布尺寸才恢复；等两帧再定位，避免视野按旧尺寸计算。
    requestAnimationFrame(() => {
      requestAnimationFrame(() => revealNode(nodeId));
    });
  }, [selectNode, setExportOpen, revealNode]);

  const toggleTaskSelection = useCallback((taskId: string) => {
    const next = new Set(selectedTaskIds);
    if (next.has(taskId)) next.delete(taskId);
    else next.add(taskId);
    setSelectedTaskIds(next);
    setScopeMode(next.size > 0 ? "selected" : "all");
  }, [selectedTaskIds]);

  const selectAllTasks = useCallback(() => {
    const allTaskIds = nodes
      .filter((node) => node.data.kind === "task" || node.data.kind === "inspire")
      .map((node) => node.id);
    setSelectedTaskIds(new Set(allTaskIds));
    setScopeMode("selected");
  }, [nodes]);

  const clearTaskSelection = useCallback(() => {
    setSelectedTaskIds(new Set());
    setScopeMode("all");
  }, []);

  const handleDownload = useCallback((content: string, filename: string, type: string) => {
    downloadFile(content, filename, type);
    // 下载由浏览器接管，页面不会自动反馈；不提示的话用户会以为按钮没生效
    toast.success(i18nT("exportDownloadStarted", language), { description: filename });
  }, [language]);

  const handleDownloadJson = useCallback(() => {
    const content = JSON.stringify(createCanvasExport({
      canvasName,
      viewport: getViewport(),
      nodes: nodes.map(toCanvasNodeSeed),
      edges: edges.map(toCanvasEdgeSeed),
      timeline,
      groups,
      ext,
    }), null, 2);
    handleDownload(content, `godeeper-${safeName}-${Date.now()}.json`, "application/json");
  }, [canvasName, edges, getViewport, nodes, timeline, groups, ext, safeName, handleDownload]);

  return (
    <Dialog open={exportOpen} onOpenChange={setExportOpen}>
      <DialogContent className="export-dialog export-dialog-v2">
        <DialogHeader>
          <DialogTitle>{t("exportReport")}</DialogTitle>
          <DialogDescription>{t("exportDescription")}</DialogDescription>
        </DialogHeader>

        {!hasNodes ? (
          <div className="export-empty">
            <p className="trace-body">{t("nothingToExport")}</p>
          </div>
        ) : (
          <div className="export-workbench">
            <div className="export-summary">
              <div className="export-summary-main">
                <span className="export-summary-title">{report.title}</span>
                <span className="export-summary-sub">
                  {t("exportScope")}：{report.scopeLabel ?? t("exportScopeAll")}
                </span>
              </div>
              <div className="export-summary-chips">
                <span>{report.tasks.length} {t("reportTasks")}</span>
                <span>{evidenceCount} {t("reportEvidence")}</span>
                <span>{resultCount} {t("reportResults")}</span>
              </div>
            </div>

            <ExportExtra />

            <section className="export-section">
              <div className="export-section-head">
                <h3>{t("exportSectionScope")}</h3>
                <p>{report.scopeLabel ?? t("exportScopeAll")}</p>
              </div>
              <div className="export-scope-tabs" role="group" aria-label={t("exportScope")}>
                <button
                  type="button"
                  className={scopeMode === "all" ? "active" : ""}
                  aria-pressed={scopeMode === "all"}
                  onClick={() => setScopeMode("all")}
                >
                  {t("exportScopeAll")}
                </button>
                <button
                  type="button"
                  className={scopeMode === "branch" ? "active" : ""}
                  aria-pressed={scopeMode === "branch"}
                  disabled={!branchRootId}
                  onClick={() => setScopeMode("branch")}
                >
                  {t("exportScopeBranch")}
                </button>
                <button
                  type="button"
                  className={scopeMode === "lasso" ? "active" : ""}
                  aria-pressed={scopeMode === "lasso"}
                  disabled={lassoNodeIds.length === 0}
                  onClick={() => setScopeMode("lasso")}
                >
                  {t("exportScopeLasso")}
                  {lassoNodeIds.length > 0 ? ` (${lassoNodeIds.length})` : ""}
                </button>
                <button
                  type="button"
                  className={scopeMode === "selected" ? "active" : ""}
                  aria-pressed={scopeMode === "selected"}
                  onClick={() => setScopeMode("selected")}
                >
                  {t("exportScopeSelected")}
                  {selectedTaskIds.size > 0 ? ` (${selectedTaskIds.size})` : ""}
                </button>
              </div>
              {scopeMode === "selected" && (
                <div className="export-selection-actions">
                  <span>{t("exportSelectedCount")} {selectedTaskIds.size}</span>
                  <button type="button" className="gd-link" onClick={selectAllTasks}>{t("exportSelectAll")}</button>
                  <button type="button" className="gd-link" onClick={clearTaskSelection}>{t("exportClearSelection")}</button>
                </div>
              )}
              <div className="export-canvas-counts">
                {nodes.length} {t("nodes")} · {edges.length} {t("links")}
              </div>
              <div className="export-provenance">
                问题来源：{t("authorUser")} {report.provenance.userQuestions} · AI 建议 {report.provenance.aiQuestions} · AI 改写 {report.provenance.aiEditedQuestions} · AI 结果 {report.provenance.aiResults}
              </div>
            </section>

            <section className="export-section">
              <div className="export-section-head">
                <h3>{t("exportSectionContent")}</h3>
                <p>{t("reportDetail")}</p>
              </div>
              <div className="export-detail-toggle" role="group" aria-label={t("reportDetail")}>
                <button
                  type="button"
                  className={detail === "full" ? "active" : ""}
                  aria-pressed={detail === "full"}
                  onClick={() => setDetail("full")}
                >
                  {t("reportDetailFull")}
                </button>
                <button
                  type="button"
                  className={detail === "summary" ? "active" : ""}
                  aria-pressed={detail === "summary"}
                  onClick={() => setDetail("summary")}
                >
                  {t("reportDetailSummary")}
                </button>
              </div>
              {detail === "summary" && (
                <div className="export-meta">{t("reportSummaryHint")}</div>
              )}
            </section>

            <section className="export-section export-section-tasks">
              <div className="export-section-head">
                <h3>{t("exportSectionTasks")}</h3>
                <p>{report.tasks.length} {t("reportTasks")}</p>
              </div>
              <div className="export-jump-hint">
                {scopeMode === "selected" ? t("exportSelectHint") : t("exportJumpHint")}
              </div>
              <ul className="export-node-list">
                {visibleTasks.map((task) => (
                  <li key={task.node.id} className="export-node-item">
                    {scopeMode === "selected" && (
                      <input
                        type="checkbox"
                        className="export-node-check"
                        checked={selectedTaskIds.has(task.node.id)}
                        onChange={() => toggleTaskSelection(task.node.id)}
                        aria-label={`${t("exportSelectTask")}：${task.question || task.node.data.title || ""}`}
                      />
                    )}
                    <button
                      type="button"
                      className="export-node-main"
                      title={t("jumpToNode")}
                      onClick={() => handleJumpToNode(task.node.id)}
                    >
                      <span className="export-node-kind">{task.path}</span>
                      <span className="export-node-title">{task.question || String(task.node.data.title ?? "Untitled")}</span>
                      <span className="export-node-kind">{authorText(task.authorLabel)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {report.tasks.length > PREVIEW_TASK_LIMIT && (
                <button
                  type="button"
                  className="export-show-all"
                  onClick={() => setShowAllTasks((value) => !value)}
                >
                  {showAllTasks
                    ? t("showFewerTasks")
                    : `${t("showAllTasks")} (${report.tasks.length})`}
                </button>
              )}
              {report.looseNotes.length > 0 && (
                <div className="export-meta">
                  {t("reportLooseNotes")} {report.looseNotes.length}
                </div>
              )}
            </section>

            <section className="export-section export-section-formats">
              <div className="export-section-head">
                <h3>{t("exportSectionFormats")}</h3>
                <p>{report.tasks.length} {t("reportTasks")} · {evidenceCount} {t("reportEvidence")} · {resultCount} {t("reportResults")}</p>
              </div>
              <div className="export-format-grid">
                <div className="export-format-card">
                  <div className="export-format-head">
                    <span className="export-format-name">{t("exportFormatJson")}</span>
                    <span className="export-format-ext">.json</span>
                  </div>
                  <p className="export-format-desc">{t("jsonRoundTripDesc")}</p>
                  <button
                    type="button"
                    className="export-format-action"
                    disabled={!hasNodes}
                    onClick={handleDownloadJson}
                  >
                    {t("downloadJson")}
                  </button>
                </div>
                <div className="export-format-card">
                  <div className="export-format-head">
                    <span className="export-format-name">{t("exportFormatMarkdown")}</span>
                    <span className="export-format-ext">.md</span>
                  </div>
                  <p className="export-format-desc">{t("markdownDesc")}</p>
                  <button
                    type="button"
                    className="export-format-action"
                    disabled={!hasNodes}
                    onClick={() => handleDownload(report.markdown, `godeeper-report-${safeName}-${Date.now()}.md`, "text/markdown")}
                  >
                    {t("downloadMarkdown")}
                  </button>
                </div>
                <div className="export-format-card">
                  <div className="export-format-head">
                    <span className="export-format-name">{t("exportFormatHtml")}</span>
                    <span className="export-format-ext">.html</span>
                  </div>
                  <p className="export-format-desc">{t("htmlDesc")}</p>
                  <button
                    type="button"
                    className="export-format-action"
                    disabled={!hasNodes}
                    onClick={() => handleDownload(report.html, `godeeper-report-${safeName}-${Date.now()}.html`, "text/html")}
                  >
                    {t("downloadHtml")}
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => setExportOpen(false)}>{t("cancel")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
