import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  type Edge,
  MarkerType,
  type Node,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from "@xyflow/react";
import {
  relatedNodeIds,
  type GraphEdge,
  type GraphNode,
  type NodeKind,
  type SoftwareGraph,
} from "@ccg/graph-core";

const LAYER_COLORS: Record<NodeKind, string> = {
  schema: "#0ea5e9",
  api: "#8b5cf6",
  hook: "#22c55e",
  component: "#f59e0b",
  page: "#f97316",
  route: "#ec4899",
  file: "#64748b",
  test: "#14b8a6",
  other: "#6b7280",
};

const ALL_LAYERS: NodeKind[] = [
  "route",
  "page",
  "component",
  "hook",
  "api",
  "schema",
  "file",
  "test",
  "other",
];

function layoutNodes(
  nodes: GraphNode[],
  focus: Set<string> | null,
): Node[] {
  const byLayer = new Map<NodeKind, GraphNode[]>();
  for (const n of nodes) {
    if (focus && !focus.has(n.id)) continue;
    const arr = byLayer.get(n.kind) ?? [];
    arr.push(n);
    byLayer.set(n.kind, arr);
  }

  const result: Node[] = [];
  ALL_LAYERS.forEach((layer, col) => {
    const list = byLayer.get(layer) ?? [];
    list.forEach((n, row) => {
      result.push({
        id: n.id,
        position: { x: col * 220, y: row * 70 },
        data: { label: n.label, kind: n.kind },
        style: {
          background: LAYER_COLORS[n.kind],
          color: "#0b1220",
          border: "1px solid rgba(0,0,0,0.2)",
          borderRadius: 8,
          padding: 8,
          fontSize: 12,
          fontWeight: 600,
          width: 180,
          opacity: focus && !focus.has(n.id) ? 0.15 : 1,
        },
      });
    });
  });
  return result;
}

function toFlowEdges(edges: GraphEdge[], focus: Set<string> | null): Edge[] {
  return edges
    .filter(
      (e) =>
        !focus || (focus.has(e.source) && focus.has(e.target)),
    )
    .map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: e.approximate ? `≈ ${e.kind}` : e.kind,
      style: {
        stroke: e.approximate ? "#fbbf24" : "#94a3b8",
        strokeWidth: 1.2,
      },
      labelStyle: { fill: "#cbd5e1", fontSize: 10 },
      markerEnd: { type: MarkerType.ArrowClosed, color: "#94a3b8" },
    }));
}

export function ExplorerApp() {
  const [graph, setGraph] = useState<SoftwareGraph | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [depth, setDepth] = useState(2);
  const [enabledLayers, setEnabledLayers] = useState<Set<NodeKind>>(
    () => new Set(ALL_LAYERS.filter((l) => l !== "file" && l !== "other")),
  );
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  useEffect(() => {
    fetch("/graph.json")
      .then(async (r) => {
        if (!r.ok) throw new Error("graph.json missing — run: bun run graph:build");
        return r.json();
      })
      .then((g: SoftwareGraph) => setGraph(g))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const focusIds = useMemo(() => {
    if (!graph || !selectedId) return null;
    return relatedNodeIds(graph, [selectedId], depth);
  }, [graph, selectedId, depth]);

  useEffect(() => {
    if (!graph) return;
    const visible = graph.nodes.filter((n) => enabledLayers.has(n.kind));
    const visibleIds = new Set(visible.map((n) => n.id));
    const focus =
      focusIds != null
        ? new Set([...focusIds].filter((id) => visibleIds.has(id)))
        : visibleIds;
    setNodes(layoutNodes(visible, focus));
    setEdges(
      toFlowEdges(
        graph.edges.filter(
          (e) => visibleIds.has(e.source) && visibleIds.has(e.target),
        ),
        focusIds ? focus : null,
      ),
    );
  }, [graph, enabledLayers, focusIds, setNodes, setEdges]);

  const selected = graph?.nodes.find((n) => n.id === selectedId) ?? null;
  const incoming =
    graph?.edges.filter((e) => e.target === selectedId) ?? [];
  const outgoing =
    graph?.edges.filter((e) => e.source === selectedId) ?? [];

  const filteredList = useMemo(() => {
    if (!graph) return [];
    const q = query.toLowerCase().trim();
    return graph.nodes
      .filter((n) => enabledLayers.has(n.kind))
      .filter(
        (n) =>
          !q ||
          n.label.toLowerCase().includes(q) ||
          n.id.toLowerCase().includes(q) ||
          (n.path ?? "").toLowerCase().includes(q) ||
          (n.symbol ?? "").toLowerCase().includes(q),
      )
      .slice(0, 80);
  }, [graph, query, enabledLayers]);

  const onNodeClick = useCallback((_: unknown, node: Node) => {
    setSelectedId(node.id);
  }, []);

  const toggleLayer = (layer: NodeKind) => {
    setEnabledLayers((prev) => {
      const next = new Set(prev);
      if (next.has(layer)) next.delete(layer);
      else next.add(layer);
      return next;
    });
  };

  if (error) {
    return (
      <div className="explorer" style={{ display: "block", padding: 40, color: "#fff" }}>
        <h1>Context Graph Explorer</h1>
        <p>{error}</p>
      </div>
    );
  }

  if (!graph) {
    return (
      <div className="explorer" style={{ display: "block", padding: 40, color: "#fff" }}>
        Loading graph…
      </div>
    );
  }

  return (
    <div className="explorer">
      <aside className="sidebar">
        <h1>Context Graph</h1>
        <p className="sub">
          {graph.stats.nodeCount} nodes · {graph.stats.edgeCount} edges ·{" "}
          {graph.repoCommit}
        </p>
        <input
          type="search"
          placeholder="Search symbol, path, layer…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label className="sub" style={{ display: "block", marginBottom: 8 }}>
          Focus depth{" "}
          <select
            value={depth}
            onChange={(e) => setDepth(Number(e.target.value))}
            style={{ width: "auto", marginLeft: 8 }}
          >
            {[1, 2, 3, 4].map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <div className="layer-filters">
          {ALL_LAYERS.map((l) => (
            <label key={l}>
              <input
                type="checkbox"
                checked={enabledLayers.has(l)}
                onChange={() => toggleLayer(l)}
              />
              {l}
            </label>
          ))}
        </div>
        <ul className="node-list">
          {filteredList.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                className={n.id === selectedId ? "active" : ""}
                onClick={() => setSelectedId(n.id)}
              >
                <div className="kind">{n.kind}</div>
                <div>{n.label}</div>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <div className="canvas-wrap">
        <div className="hint">
          Click a node · yellow ≈ approximate edges · layers left→right
        </div>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={onNodeClick}
          fitView
          minZoom={0.2}
        >
          <Background gap={18} color="#1f2937" />
          <Controls />
        </ReactFlow>
      </div>

      <aside className="detail">
        {!selected ? (
          <p className="empty">Select a node to inspect relationships.</p>
        ) : (
          <>
            <h2>{selected.label}</h2>
            <div className="meta">
              <div>
                <strong>id</strong> {selected.id}
              </div>
              <div>
                <strong>layer</strong> {selected.layer}
              </div>
              <div>
                <strong>symbol</strong> {selected.symbol ?? "—"}
              </div>
              <div>
                <strong>file</strong> {selected.path ?? "—"}
              </div>
            </div>
            <h3>Incoming</h3>
            <ul className="edge-list">
              {incoming.length === 0 && <li className="empty">None</li>}
              {incoming.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    style={{
                      background: "none",
                      border: "none",
                      color: "#93c5fd",
                      cursor: "pointer",
                      padding: 0,
                      font: "inherit",
                    }}
                    onClick={() => setSelectedId(e.source)}
                  >
                    {e.source}
                  </button>
                  <span className={`badge ${e.approximate ? "approx" : ""}`}>
                    {e.kind}
                  </span>
                </li>
              ))}
            </ul>
            <h3>Outgoing</h3>
            <ul className="edge-list">
              {outgoing.length === 0 && <li className="empty">None</li>}
              {outgoing.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    style={{
                      background: "none",
                      border: "none",
                      color: "#93c5fd",
                      cursor: "pointer",
                      padding: 0,
                      font: "inherit",
                    }}
                    onClick={() => setSelectedId(e.target)}
                  >
                    {e.target}
                  </button>
                  <span className={`badge ${e.approximate ? "approx" : ""}`}>
                    {e.kind}
                  </span>
                </li>
              ))}
            </ul>
            <h3>Nearby (focus set)</h3>
            <ul className="edge-list">
              {[...(focusIds ?? [])].slice(0, 20).map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    style={{
                      background: "none",
                      border: "none",
                      color: "#e5e7eb",
                      cursor: "pointer",
                      padding: 0,
                      font: "inherit",
                    }}
                    onClick={() => setSelectedId(id)}
                  >
                    {id}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>
    </div>
  );
}
