"use client";

import { useMemo } from "react";
import { Background, Controls, ReactFlow } from "@xyflow/react";
import { nodeTypes, edgeTypes } from "@/components/canvas/node-types";
import { buildEdge, buildNode } from "@/lib/canvas-store";
import { useT } from "@/lib/i18n";
import type { CanvasEdgeSeed, CanvasNodeSeed } from "@/lib/types";

export interface CanvasSnapshotLike {
  nodes?: CanvasNodeSeed[];
  edges?: CanvasEdgeSeed[];
}

interface ReadOnlyCanvasProps {
  snapshot: CanvasSnapshotLike | null;
  /** 右侧附加面板（如分享页留言区）；不传则画布占满宽度 */
  children?: React.ReactNode;
}

/** 分享页与公开发布页共用的只读画布渲染 */
export function ReadOnlyCanvas({ snapshot, children }: ReadOnlyCanvasProps) {
  const t = useT();

  const flowNodes = useMemo(() => {
    const seeds = Array.isArray(snapshot?.nodes) ? snapshot!.nodes! : [];
    return seeds.map((seed) => ({
      ...buildNode(seed),
      draggable: false,
      connectable: false,
      selectable: false,
      style: { pointerEvents: "none" as const },
    }));
  }, [snapshot]);

  const flowEdges = useMemo(() => {
    const seeds = Array.isArray(snapshot?.edges) ? snapshot!.edges! : [];
    return seeds.map((seed) => buildEdge(seed, "bezier"));
  }, [snapshot]);

  // 画布本身是图形界面，读屏软件很难理解；提供一份结构化的文字版。
  const textItems = flowNodes
    .map((node) => ({
      id: node.id,
      title: String(node.data.title ?? "").trim(),
      body: String(node.data.body ?? "").trim(),
    }))
    .filter((item) => item.title || item.body);

  return (
    <>
      <div className="read-only-shell">
        <div className="read-only-canvas">
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            fitView
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            panOnDrag
            zoomOnScroll
            minZoom={0.2}
            maxZoom={1.4}
            proOptions={{ hideAttribution: true }}
            aria-label={t("readOnlyCanvasLabel")}
          >
            <Background color="#d7d0c1" gap={22} size={1.2} />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>

        {children ? (
          <aside className="read-only-aside">
            {children}
          </aside>
        ) : null}
      </div>

      <section className="sr-only" aria-label={t("readOnlyTextHeading")}>
        <h2>{t("readOnlyTextHeading")}</h2>
        {textItems.length === 0 ? (
          <p>{t("readOnlyTextEmpty")}</p>
        ) : (
          <ol>
            {textItems.map((item) => (
              <li key={item.id}>
                {item.title ? <h3>{item.title}</h3> : null}
                {item.body ? <p>{item.body}</p> : null}
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
