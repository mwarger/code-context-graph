import { describe, expect, it } from "vitest";
import { buildContextPack } from "@ccg/graph-core";
import { extractSoftwareGraph } from "@ccg/graph-extract";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

describe("pack scoring smoke", () => {
  it("builds a graph and a pack for status display", () => {
    const graph = extractSoftwareGraph({
      workspaceRoot: root,
      appRoot: path.join(root, "apps", "demo"),
    });
    expect(graph.nodes.length).toBeGreaterThan(10);
    expect(graph.nodes.some((n) => n.symbol === "TicketStatusBadge")).toBe(
      true,
    );
    expect(graph.nodes.some((n) => n.kind === "schema")).toBe(true);

    const pack = buildContextPack(graph, {
      task: "change how ticket status is displayed",
      depth: 2,
    });
    expect(pack.files.length).toBeGreaterThan(0);
    const paths = pack.files.map((f) => f.path).join("\n");
    expect(paths).toMatch(/TicketStatusBadge|status/i);
  });
});
