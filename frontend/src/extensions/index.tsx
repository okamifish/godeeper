"use client";

import type { MentionTarget } from "@/lib/mentions";

/**
 * 中性扩展插槽：公开版全部返回 null。
 * 可选实现可以整体替换本文件，在对应位置挂载自己的界面；
 * 插槽命名只描述位置，不描述具体功能。
 */

export function TopBarExtra() {
  return null;
}

export function SidebarExtra() {
  return null;
}

export function CanvasExtra() {
  return null;
}

export function NodeActionsExtra(_props: { nodeId: string }) {
  return null;
}

export function TaskNodeExtra(_props: { nodeId: string }) {
  return null;
}

export function RightPanelExtra() {
  return null;
}

export function ExportExtra() {
  return null;
}

export function SearchExtra(_props: { query: string; onPick: (target: MentionTarget) => void }) {
  return null;
}

export function MentionExtra(_props: {
  query: string;
  sourceNodeId: string;
  activeCanvasId: string;
  onSelect: (target: MentionTarget) => void;
}) {
  return null;
}
