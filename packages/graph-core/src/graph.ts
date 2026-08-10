import type { GraphEdge, GraphNode, NodeKind, SoftwareGraph } from "./types.js";

export function indexNodes(graph: SoftwareGraph): Map<string, GraphNode> {
  return new Map(graph.nodes.map((n) => [n.id, n]));
}

export function buildAdjacency(
  edges: GraphEdge[],
  directed: boolean,
): Map<string, Array<{ peer: string; edge: GraphEdge }>> {
  const adj = new Map<string, Array<{ peer: string; edge: GraphEdge }>>();
  const link = (from: string, to: string, edge: GraphEdge) => {
    const arr = adj.get(from) ?? [];
    arr.push({ peer: to, edge });
    adj.set(from, arr);
  };
  for (const e of edges) {
    link(e.source, e.target, e);
    if (!directed) link(e.target, e.source, e);
  }
  return adj;
}

export function clampDepth(depth: number, fallback = 2): number {
  if (!Number.isFinite(depth)) return fallback;
  return Math.max(1, Math.min(4, Math.floor(depth)));
}

/** Undirected BFS neighborhood including seeds. */
export function relatedNodeIds(
  graph: SoftwareGraph,
  seedIds: string[],
  depth = 2,
): Set<string> {
  const d = clampDepth(depth, 2);
  const adj = buildAdjacency(graph.edges, false);
  const set = new Set<string>(seedIds.filter((id) => graph.nodes.some((n) => n.id === id)));
  let frontier = [...set];
  for (let hop = 0; hop < d; hop++) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const { peer } of adj.get(id) ?? []) {
        if (!set.has(peer)) {
          set.add(peer);
          next.push(peer);
        }
      }
    }
    frontier = next;
  }
  return set;
}

/** Walk only edge direction source→target (downstream) or reverse (upstream). */
export function directedWalk(
  graph: SoftwareGraph,
  seedIds: string[],
  direction: "upstream" | "downstream",
  depth = 2,
): Set<string> {
  const d = clampDepth(depth, 2);
  const adj = buildAdjacency(graph.edges, true);
  // For upstream: reverse edges (walk targets → sources)
  const set = new Set<string>(seedIds.filter((id) => graph.nodes.some((n) => n.id === id)));
  let frontier = [...set];
  for (let hop = 0; hop < d; hop++) {
    const next: string[] = [];
    for (const id of frontier) {
      if (direction === "downstream") {
        for (const { peer } of adj.get(id) ?? []) {
          if (!set.has(peer)) {
            set.add(peer);
            next.push(peer);
          }
        }
      } else {
        // upstream: find nodes that point to id
        for (const e of graph.edges) {
          if (e.target === id && !set.has(e.source)) {
            set.add(e.source);
            next.push(e.source);
          }
        }
      }
    }
    frontier = next;
  }
  return set;
}

export function subgraph(
  graph: SoftwareGraph,
  nodeIds: Set<string>,
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const nodes = graph.nodes.filter((n) => nodeIds.has(n.id));
  const edges = graph.edges.filter(
    (e) => nodeIds.has(e.source) && nodeIds.has(e.target),
  );
  return { nodes, edges };
}

export function findNodesByQuery(
  graph: SoftwareGraph,
  query: string,
): GraphNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const exact: GraphNode[] = [];
  const partial: GraphNode[] = [];

  for (const n of graph.nodes) {
    const id = n.id.toLowerCase();
    const label = n.label.toLowerCase();
    const symbol = (n.symbol ?? "").toLowerCase();
    const path = (n.path ?? "").toLowerCase();
    const basename = path.split("/").pop() ?? "";

    if (
      id === q ||
      label === q ||
      symbol === q ||
      path === q ||
      path.endsWith("/" + q) ||
      basename === q
    ) {
      exact.push(n);
      continue;
    }
    if (
      id.includes(q) ||
      label.includes(q) ||
      symbol.includes(q) ||
      path.includes(q)
    ) {
      partial.push(n);
    }
  }

  return exact.length > 0 ? exact : partial;
}

export function computeStats(
  nodes: GraphNode[],
  edges: GraphEdge[],
): SoftwareGraph["stats"] {
  const byKind: Partial<Record<NodeKind, number>> = {};
  for (const n of nodes) {
    byKind[n.kind] = (byKind[n.kind] ?? 0) + 1;
  }
  const byEdgeKind: SoftwareGraph["stats"]["byEdgeKind"] = {};
  for (const e of edges) {
    byEdgeKind[e.kind] = (byEdgeKind[e.kind] ?? 0) + 1;
  }
  return {
    nodeCount: nodes.length,
    edgeCount: edges.length,
    byKind,
    byEdgeKind,
  };
}

export function hopDistance(
  graph: SoftwareGraph,
  seeds: Set<string>,
  targetId: string,
): number {
  if (seeds.has(targetId)) return 0;
  const adj = buildAdjacency(graph.edges, false);
  const seen = new Set<string>(seeds);
  let frontier = [...seeds];
  let dist = 0;
  while (frontier.length > 0) {
    dist += 1;
    const next: string[] = [];
    for (const id of frontier) {
      for (const { peer } of adj.get(id) ?? []) {
        if (peer === targetId) return dist;
        if (!seen.has(peer)) {
          seen.add(peer);
          next.push(peer);
        }
      }
    }
    frontier = next;
  }
  return Number.POSITIVE_INFINITY;
}
