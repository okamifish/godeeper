"use client";

import { useState } from "react";
import { useShallow } from "zustand/react/shallow";
import type { GoDeeperFlowNode } from "@/lib/types";
import { useCanvasStore } from "@/lib/canvas-store";
import { useT } from "@/lib/i18n";
import { MAX_NODE_BODY_CHARS, buildCatalogBody, clampNodeBody, type CatalogItem, type NodeCatalog } from "@/lib/node-body";
import { NodeMarkdown } from "./node-markdown";

interface CatalogListProps {
  nodeId: string;
  catalog: NodeCatalog;
  label: string;
}

/**
 * 结果目录卡列表：一次运行的多条答案收进一张卡。
 * 支持折叠、逐条编辑、逐条物化任务节点。
 */
export function CatalogList({ nodeId, catalog, label }: CatalogListProps) {
  const t = useT();
  const items = catalog.items;
  const collapsed = catalog.collapsed;

  const childNodes = useCanvasStore(
    useShallow((s) =>
      s.nodes.filter(
        (node) => node.data.kind === "task" && node.data.sourceCatalogId === nodeId,
      ),
    ),
  );
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);
  const pushHistory = useCanvasStore((s) => s.pushHistory);
  const materializeCatalogItem = useCanvasStore((s) => s.materializeCatalogItem);
  const toggleCatalogChild = useCanvasStore((s) => s.toggleCatalogChild);
  const selectNode = useCanvasStore((s) => s.selectNode);
  const focusNode = useCanvasStore((s) => s.focusNode);

  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");

  // 行状态由「是否已有子任务」派生，删除子节点后自动回到未物化。
  const childByItem = new Map<string, GoDeeperFlowNode>();
  for (const node of childNodes) {
    const itemId = node.data.sourceCatalogItemId ?? node.data.sourceResultItemId;
    if (itemId) childByItem.set(itemId, node);
  }

  const focusChild = (child: GoDeeperFlowNode | undefined) => {
    if (!child) return;
    selectNode(child.id);
    focusNode(child.id);
  };

  const commitCatalog = (next: NodeCatalog) => {
    pushHistory();
    updateNodeData(nodeId, {
      catalog: next,
      body: buildCatalogBody(next.items),
    });
  };

  const itemStateLabel = (child: GoDeeperFlowNode | undefined) => {
    if (!child) return t("resultItemOpen");
    if (child.data.catalogHidden) return t("resultItemCollapsed");
    if (child.data.taskStatus === "running") return t("running");
    if (child.data.taskStatus === "complete") return t("resultItemExtended");
    return t("resultItemExtended");
  };

  const toggleCollapsed = () => {
    commitCatalog({ ...catalog, collapsed: !collapsed });
  };

  const beginEdit = (index: number) => {
    const item = items[index];
    if (!item) return;
    setEditingIndex(index);
    setDraftTitle(item.title);
    setDraftBody(item.body);
  };

  const saveEdit = () => {
    if (editingIndex === null) return;
    const nextItems = items.map((item, i) =>
      i === editingIndex
        ? { ...item, title: draftTitle.trim(), body: clampNodeBody(draftBody) }
        : item,
    );
    commitCatalog({ ...catalog, items: nextItems });
    setEditingIndex(null);
  };

  const handleEditorKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setEditingIndex(null);
      return;
    }
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      saveEdit();
    }
  };

  const copyItem = (item: CatalogItem) => {
    const text = [item.title, item.body].filter(Boolean).join("\n");
    try {
      void navigator.clipboard?.writeText(text);
    } catch {
      // 剪贴板不可用时忽略
    }
  };

  return (
    <div className="result-catalog">
      <div className="result-catalog-head">
        {/* 目录区的语义标题：h2 -> h3（条目）避免 h4 前缺层级。
            依据：accessibility.md §1 Headings（不要跳级 / 不用假标题）。 */}
        <h2 className="node-chip">{label}</h2>
        <span className="result-catalog-count">
          {items.length} {t("resultCatalogAnswers")}
        </span>
        <button
          type="button"
          className="result-catalog-toggle nodrag"
          onClick={(event) => {
            event.stopPropagation();
            toggleCollapsed();
          }}
        >
          {collapsed ? t("resultCatalogExpand") : t("resultCatalogCollapse")}
        </button>
      </div>

      {collapsed ? (
        <ol className="result-catalog-titles">
          {items.map((item, index) => {
            const child = childByItem.get(item.id);
            return (
              <li
                key={item.id}
                className={child ? "has-child" : undefined}
                onClick={() => {
                  if (child) {
                    if (child.data.catalogHidden) toggleCatalogChild(nodeId, item.id);
                    else focusChild(child);
                  }
                }}
              >
                <span className="result-catalog-index">{index + 1}</span>
                <span>{item.title || item.body.slice(0, 40)}</span>
                {child ? (
                  <span className="result-catalog-state">{itemStateLabel(child)}</span>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="result-catalog-scroll nodrag nowheel">
          {items.map((item, index) => {
            const child = childByItem.get(item.id);
            return (
              <section
                key={item.id}
                className="result-catalog-item"
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  beginEdit(index);
                }}
                onClick={(event) => {
                  if (editingIndex !== null) return;
                  const target = event.target as HTMLElement;
                  if (target.closest("button, textarea, input, a")) return;
                  if (window.getSelection()?.toString()) return;
                  event.stopPropagation();
                  if (child) {
                    if (child.data.catalogHidden) toggleCatalogChild(nodeId, item.id);
                    else focusChild(child);
                  }
                }}
              >
                {editingIndex === index ? (
                  <div
                    className="result-catalog-editor"
                    onBlur={(event) => {
                      if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
                      saveEdit();
                    }}
                  >
                    <textarea
                      className="result-catalog-edit-title nodrag nowheel"
                      value={draftTitle}
                      onChange={(event) => setDraftTitle(event.target.value)}
                      onKeyDown={handleEditorKeyDown}
                      rows={1}
                    />
                    <textarea
                      className="result-catalog-edit-body nodrag nowheel"
                      value={draftBody}
                      onChange={(event) => setDraftBody(clampNodeBody(event.target.value))}
                      onKeyDown={handleEditorKeyDown}
                      rows={4}
                    />
                    <div className="result-catalog-edit-hint">
                      <span>{draftBody.length} / {MAX_NODE_BODY_CHARS}</span>
                      <button type="button" className="nodrag" onClick={saveEdit}>
                        {t("save")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="result-catalog-item-head">
                      <span className="result-catalog-index">{index + 1}</span>
                      <h3>{item.title}</h3>
                      {child ? (
                        <span className="result-catalog-state">{t("resultItemExtended")}</span>
                      ) : null}
                      <button
                        type="button"
                        className="result-catalog-copy nodrag"
                        title={t("copy")}
                        onClick={(event) => {
                          event.stopPropagation();
                          copyItem(item);
                        }}
                      >
                        ⧉
                      </button>
                      <button
                        type="button"
                        className="result-catalog-extend nodrag"
                        onClick={(event) => {
                          event.stopPropagation();
                          if (child) {
                            toggleCatalogChild(nodeId, item.id);
                            return;
                          }
                          materializeCatalogItem(nodeId, item.id);
                        }}
                      >
                        {child
                          ? child.data.catalogHidden
                            ? t("resultCatalogExpand")
                            : t("resultCatalogCollapse")
                          : t("resultItemExtend")}
                      </button>
                    </div>
                    <div className="result-catalog-body">
                      <NodeMarkdown content={item.body} />
                    </div>
                  </>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
