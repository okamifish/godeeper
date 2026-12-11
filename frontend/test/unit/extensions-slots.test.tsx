import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import {
  CanvasExtra,
  ExportExtra,
  MentionExtra,
  NodeActionsExtra,
  RightPanelExtra,
  SearchExtra,
  SidebarExtra,
  TaskNodeExtra,
  TopBarExtra,
} from "@/extensions";

const noop = vi.fn();

describe("extension slots", () => {
  it("are neutral placeholders in the public build", () => {
    const cases = [
      render(<TopBarExtra />),
      render(<SidebarExtra />),
      render(<CanvasExtra />),
      render(<NodeActionsExtra nodeId="n1" />),
      render(<TaskNodeExtra nodeId="n1" />),
      render(<RightPanelExtra />),
      render(<ExportExtra />),
      render(<SearchExtra query="q" onPick={noop} />),
      render(<MentionExtra query="q" sourceNodeId="n1" activeCanvasId="c1" onSelect={noop} />),
    ];

    for (const result of cases) {
      expect(result.container.innerHTML).toBe("");
      result.unmount();
    }
  });
});
