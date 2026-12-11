"use client";

import { useMemo } from "react";
import { useCanvasStore } from "@/lib/canvas-store";
import { Search } from "lucide-react";
import { formatMentionsForText } from "@/lib/mentions";
import { SearchExtra } from "@/extensions";

interface UnifiedSearchResultsProps {
  open: boolean;
  query: string;
  onClose: () => void;
}

/** 当前画布搜索结果面板。 */
export function UnifiedSearchResults({ open, query, onClose }: UnifiedSearchResultsProps) {
  const nodes = useCanvasStore((s) => s.nodes);
  const focusNode = useCanvasStore((s) => s.focusNode);
  const jumpToMention = useCanvasStore((s) => s.jumpToMention);

  const trimmed = query.trim();

  const localMatches = useMemo(() => {
    if (!trimmed) return [];
    const q = trimmed.toLowerCase();
    return nodes
      .filter(
        (node) =>
          node.data.title.toLowerCase().includes(q) ||
          node.data.body.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [nodes, trimmed]);

  if (!open || !trimmed) return null;

  const pickLocal = (nodeId: string) => {
    focusNode(nodeId);
    onClose();
  };

  return (
    <div className="search-results-panel" role="listbox" aria-label="搜索结果">
      {localMatches.length > 0 ? (
        <div className="search-results-section">
          <div className="search-results-label">当前画布</div>
          {localMatches.map((node) => (
            <button key={node.id} className="search-result-item" onClick={() => pickLocal(node.id)}>
              <Search size={13} className="search-result-icon" />
              <span className="search-result-main">
                <span className="search-result-title">{node.data.title || "(无标题节点)"}</span>
                {node.data.body ? (
                  <span className="search-result-body">{formatMentionsForText(node.data.body)}</span>
                ) : null}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="search-results-status">没有找到匹配的节点。</div>
      )}
      <SearchExtra
        query={trimmed}
        onPick={(target) => {
          void jumpToMention(target);
          onClose();
        }}
      />
    </div>
  );
}
