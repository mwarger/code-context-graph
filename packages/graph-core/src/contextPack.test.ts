import { describe, expect, it } from "vitest";
import {
  buildContextPack,
  formatContextPackMarkdown,
  tokenizeTask,
} from "./contextPack.js";
import type { SoftwareGraph } from "./types.js";

const sample: SoftwareGraph = {
  schemaVersion: 1,
  generatedAt: "2026-01-01T00:00:00.000Z",
  repoCommit: "abc123",
  root: ".",
  nodes: [
    {
      id: "schema:tickets",
      kind: "schema",
      label: "tickets",
      layer: "schema",
      path: "apps/demo/convex/schema.ts",
      symbol: "tickets",
    },
    {
      id: "api:tickets.updateStatus",
      kind: "api",
      label: "tickets.updateStatus",
      layer: "api",
      path: "apps/demo/convex/tickets.ts",
      symbol: "updateStatus",
    },
    {
      id: "component:TicketStatusBadge",
      kind: "component",
      label: "TicketStatusBadge",
      layer: "component",
      path: "apps/demo/src/components/TicketStatusBadge.tsx",
      symbol: "TicketStatusBadge",
    },
    {
      id: "page:TicketDetailPage",
      kind: "page",
      label: "TicketDetailPage",
      layer: "page",
      path: "apps/demo/src/pages/TicketDetailPage.tsx",
      symbol: "TicketDetailPage",
    },
  ],
  edges: [
    {
      id: "e1",
      source: "api:tickets.updateStatus",
      target: "schema:tickets",
      kind: "writes_table",
      approximate: false,
    },
    {
      id: "e2",
      source: "component:TicketStatusBadge",
      target: "api:tickets.updateStatus",
      kind: "calls_api",
      approximate: true,
    },
    {
      id: "e3",
      source: "page:TicketDetailPage",
      target: "component:TicketStatusBadge",
      kind: "renders",
      approximate: true,
    },
  ],
  stats: { nodeCount: 4, edgeCount: 3, byKind: {}, byEdgeKind: {} },
  honesty: ["test honesty"],
};

describe("tokenizeTask", () => {
  it("drops stopwords", () => {
    const tokens = tokenizeTask("change how ticket status is displayed");
    expect(tokens).toContain("ticket");
    expect(tokens).toContain("status");
    expect(tokens).toContain("displayed");
    expect(tokens).not.toContain("how");
  });
});

describe("buildContextPack", () => {
  it("anchors status display task to status-related nodes", () => {
    const pack = buildContextPack(sample, {
      task: "change how ticket status is displayed",
      depth: 2,
    });
    expect(pack.anchors.length).toBeGreaterThan(0);
    const ids = pack.anchors.map((a) => a.nodeId).join(" ");
    expect(ids).toMatch(/status|ticket/i);
    expect(pack.files.some((f) => f.path.includes("TicketStatusBadge"))).toBe(
      true,
    );
    const md = formatContextPackMarkdown(pack);
    expect(md).toContain("Agent context pack");
    expect(md).toContain("Relevant files");
  });
});
