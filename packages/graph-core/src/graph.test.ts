import { describe, expect, it } from "vitest";
import {
  clampDepth,
  directedWalk,
  findNodesByQuery,
  relatedNodeIds,
} from "./graph.js";
import type { SoftwareGraph } from "./types.js";

const sample: SoftwareGraph = {
  schemaVersion: 1,
  generatedAt: "2026-01-01T00:00:00.000Z",
  repoCommit: "test",
  root: ".",
  nodes: [
    { id: "schema:tickets", kind: "schema", label: "tickets", layer: "schema", path: "convex/schema.ts", symbol: "tickets" },
    { id: "api:tickets.getById", kind: "api", label: "tickets.getById", layer: "api", path: "convex/tickets.ts", symbol: "getById" },
    { id: "hook:useTicket", kind: "hook", label: "useTicket", layer: "hook", path: "src/hooks/useTicket.ts", symbol: "useTicket" },
    { id: "component:TicketStatusBadge", kind: "component", label: "TicketStatusBadge", layer: "component", path: "src/components/TicketStatusBadge.tsx", symbol: "TicketStatusBadge" },
    { id: "page:TicketDetailPage", kind: "page", label: "TicketDetailPage", layer: "page", path: "src/pages/TicketDetailPage.tsx", symbol: "TicketDetailPage" },
    { id: "route:/tickets/:id", kind: "route", label: "/tickets/:id", layer: "route", path: "src/routes.tsx", symbol: "/tickets/:id" },
  ],
  edges: [
    { id: "e1", source: "api:tickets.getById", target: "schema:tickets", kind: "reads_table", approximate: false },
    { id: "e2", source: "hook:useTicket", target: "api:tickets.getById", kind: "calls_api", approximate: true },
    { id: "e3", source: "component:TicketStatusBadge", target: "hook:useTicket", kind: "uses_hook", approximate: false },
    { id: "e4", source: "page:TicketDetailPage", target: "component:TicketStatusBadge", kind: "renders", approximate: true },
    { id: "e5", source: "route:/tickets/:id", target: "page:TicketDetailPage", kind: "routes_to", approximate: false },
  ],
  stats: { nodeCount: 6, edgeCount: 5, byKind: {}, byEdgeKind: {} },
  honesty: [],
};

describe("relatedNodeIds", () => {
  it("includes the full vertical spine at depth 4", () => {
    const ids = relatedNodeIds(sample, ["component:TicketStatusBadge"], 4);
    expect(ids.has("schema:tickets")).toBe(true);
    expect(ids.has("route:/tickets/:id")).toBe(true);
  });

  it("clamps depth", () => {
    expect(clampDepth(0)).toBe(1);
    expect(clampDepth(99)).toBe(4);
  });
});

describe("directedWalk", () => {
  it("walks upstream from component toward schema", () => {
    // Upstream: nodes that point toward the component along reverse edges.
    // page renders component, so page is upstream of component in "who depends on me" sense
    // Our upstream walks reverse of source→target (who points to me).
    const up = directedWalk(sample, ["component:TicketStatusBadge"], "upstream", 2);
    expect(up.has("page:TicketDetailPage")).toBe(true);
  });

  it("walks downstream from api toward schema", () => {
    const down = directedWalk(sample, ["api:tickets.getById"], "downstream", 1);
    expect(down.has("schema:tickets")).toBe(true);
  });
});

describe("findNodesByQuery", () => {
  it("finds by symbol", () => {
    const nodes = findNodesByQuery(sample, "TicketStatusBadge");
    expect(nodes[0]?.id).toBe("component:TicketStatusBadge");
  });
});
