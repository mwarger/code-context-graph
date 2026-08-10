import {
  clampDepth,
  findNodesByQuery,
  hopDistance,
  indexNodes,
  relatedNodeIds,
  subgraph,
} from "./graph.js";
import {
  DEFAULT_HONESTY,
  LAYER_ORDER,
  type ContextPack,
  type FileRelevance,
  type GraphNode,
  type NodeKind,
  type ResolvedAnchor,
  type SoftwareGraph,
} from "./types.js";

const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "how",
  "to",
  "for",
  "and",
  "or",
  "of",
  "in",
  "on",
  "is",
  "are",
  "be",
  "change",
  "update",
  "fix",
  "add",
  "make",
  "show",
  "with",
  "from",
  "that",
  "this",
  "it",
  "as",
  "by",
  "we",
  "our",
  "should",
  "can",
  "when",
  "where",
  "what",
  "please",
  "need",
  "want",
]);

/** Task-token synonyms for TinyDesk demo (deterministic, boring). */
const SYNONYMS: Record<string, string[]> = {
  status: ["status", "ticketstatus", "ticketstatusbadge", "updatestatus", "open", "closed", "resolved"],
  priority: ["priority", "ticketpriority", "prioritybadge", "p0", "p1", "p2"],
  ticket: ["ticket", "tickets", "ticketlist", "ticketdetail", "ticketdetailpage"],
  comment: ["comment", "comments", "ticketcomment", "commentlist"],
  user: ["user", "users", "assignee", "author"],
  team: ["team", "teams"],
  assign: ["assign", "assignee", "assignedto"],
  list: ["list", "ticketlist", "listtickets"],
  display: ["display", "badge", "label", "ui", "component"],
  avatar: ["avatar", "author", "user"],
  transition: ["transition", "status", "updatestatus", "allowed"],
};

export function tokenizeTask(task: string): string[] {
  return task
    .toLowerCase()
    .replace(/[^a-z0-9\s:/._-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

function expandTokens(tokens: string[]): string[] {
  const out = new Set<string>(tokens);
  for (const t of tokens) {
    for (const [key, vals] of Object.entries(SYNONYMS)) {
      if (t.includes(key) || key.includes(t) || vals.includes(t)) {
        for (const v of vals) out.add(v);
        out.add(key);
      }
    }
  }
  return [...out];
}

function scoreNodeForTokens(node: GraphNode, tokens: string[]): number {
  if (tokens.length === 0) return 0;
  const hay = [node.id, node.label, node.symbol ?? "", node.path ?? "", node.kind]
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  let score = 0;
  for (const t of tokens) {
    const norm = t.replace(/[^a-z0-9]/g, "");
    if (!norm) continue;
    if (hay === norm) score += 12;
    else if (hay.includes(norm)) score += 6;
    else if (norm.includes(hay) && hay.length > 3) score += 3;
  }
  // Prefer concrete UI/API/schema over generic files
  const layerBoost: Partial<Record<NodeKind, number>> = {
    component: 2,
    page: 2,
    hook: 2,
    api: 2,
    schema: 1.5,
    route: 1,
  };
  score += layerBoost[node.kind] ?? 0;
  return score;
}

export function resolveTaskAnchors(
  graph: SoftwareGraph,
  task: string,
  maxAnchors = 5,
): ResolvedAnchor[] {
  const tokens = expandTokens(tokenizeTask(task));
  const scored = graph.nodes
    .map((n) => ({ node: n, score: scoreNodeForTokens(n, tokens) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const anchors: ResolvedAnchor[] = [];
  const seen = new Set<string>();
  for (const { node, score } of scored) {
    if (seen.has(node.id)) continue;
    seen.add(node.id);
    anchors.push({
      nodeId: node.id,
      reason: `Matched task tokens against ${node.kind} "${node.label}"`,
      source: "task-token",
      score,
      path: node.path,
    });
    if (anchors.length >= maxAnchors) break;
  }
  return anchors;
}

export function resolveQueryAnchors(
  graph: SoftwareGraph,
  query: string,
): ResolvedAnchor[] {
  const nodes = findNodesByQuery(graph, query);
  return nodes.slice(0, 10).map((n) => ({
    nodeId: n.id,
    reason: `Matched query "${query}"`,
    source: (n.path && (n.path === query || n.path.endsWith(query))
      ? "path"
      : n.symbol === query
        ? "symbol"
        : n.id === query
          ? "node-id"
          : "label") as ResolvedAnchor["source"],
    path: n.path,
  }));
}

const LAYER_WEIGHT: Partial<Record<NodeKind, number>> = {
  schema: 1.2,
  api: 1.3,
  hook: 1.2,
  component: 1.3,
  page: 1.2,
  route: 1.0,
  test: 0.8,
  file: 0.5,
  other: 0.4,
};

function fileRelevanceFromNodes(
  graph: SoftwareGraph,
  nodeIds: Set<string>,
  seeds: Set<string>,
  taskTokens: string[] = [],
): FileRelevance[] {
  const byPath = new Map<string, FileRelevance>();
  const idx = indexNodes(graph);
  const tokens = taskTokens.map((t) => t.replace(/[^a-z0-9]/g, ""));

  for (const id of nodeIds) {
    const n = idx.get(id);
    if (!n?.path) continue;
    // Prefer symbol/layer nodes over generic file nodes when ranking the same path
    const hop = hopDistance(graph, seeds, id);
    const certainty = graph.edges.some(
      (e) =>
        (e.source === id || e.target === id) &&
        nodeIds.has(e.source) &&
        nodeIds.has(e.target) &&
        !e.approximate,
    )
      ? 1.1
      : 1.0;
    let score =
      (LAYER_WEIGHT[n.kind] ?? 0.5) *
      (1 / (1 + hop)) *
      certainty *
      10;

    // Path / label token boost (helps shared/status.ts for "status" tasks)
    const pathHay = `${n.path} ${n.label} ${n.symbol ?? ""}`.toLowerCase();
    for (const t of tokens) {
      if (t.length > 2 && pathHay.includes(t)) score += 4;
    }
    if (n.kind === "file") score *= 0.85;

    const existing = byPath.get(n.path);
    if (!existing) {
      byPath.set(n.path, {
        path: n.path,
        score,
        reasons: [`${n.kind}:${n.label} (hop ${hop === Infinity ? "?" : hop})`],
        nodeIds: [n.id],
        layers: [n.kind],
      });
    } else {
      existing.score = Math.max(existing.score, score) + score * 0.15;
      existing.reasons.push(`${n.kind}:${n.label}`);
      if (!existing.nodeIds.includes(n.id)) existing.nodeIds.push(n.id);
      if (!existing.layers.includes(n.kind)) existing.layers.push(n.kind);
    }
  }

  return [...byPath.values()].sort((a, b) => b.score - a.score);
}

function architectureSummary(
  nodes: GraphNode[],
  edges: { kind: string; approximate: boolean }[],
): string {
  const byLayer = new Map<NodeKind, string[]>();
  for (const n of nodes) {
    const arr = byLayer.get(n.kind) ?? [];
    arr.push(n.label);
    byLayer.set(n.kind, arr);
  }
  const parts: string[] = [];
  for (const layer of LAYER_ORDER) {
    const labels = byLayer.get(layer);
    if (!labels?.length) continue;
    const uniq = [...new Set(labels)].slice(0, 8);
    parts.push(`- **${layer}**: ${uniq.join(", ")}`);
  }
  const approx = edges.filter((e) => e.approximate).length;
  parts.push(
    `- **edges in focus**: ${edges.length} (${approx} approximate)`,
  );
  return parts.join("\n");
}

export type BuildContextPackOptions = {
  task: string;
  depth?: number;
  /** Prefer these anchors (inspect/query) instead of pure task scoring. */
  anchorQuery?: string;
  maxFiles?: number;
  staleWarning?: string;
};

export function buildContextPack(
  graph: SoftwareGraph,
  options: BuildContextPackOptions,
): ContextPack {
  // Default depth 3 so file-import chains (component → file → lib → shared) stay in focus
  const depth = clampDepth(options.depth ?? 3, 3);
  const maxFiles = options.maxFiles ?? 14;

  let anchors: ResolvedAnchor[];
  if (options.anchorQuery) {
    anchors = resolveQueryAnchors(graph, options.anchorQuery);
    if (anchors.length === 0) {
      anchors = resolveTaskAnchors(graph, options.task || options.anchorQuery);
    }
  } else {
    anchors = resolveTaskAnchors(graph, options.task);
  }

  const seedIds = anchors.map((a) => a.nodeId);
  const focusIds = relatedNodeIds(graph, seedIds, depth);
  const seeds = new Set(seedIds);
  const taskTokens = expandTokens(tokenizeTask(options.task));
  const { nodes, edges } = subgraph(graph, focusIds);
  const filesAll = fileRelevanceFromNodes(
    graph,
    focusIds,
    seeds,
    taskTokens,
  );
  // Prefer non-generic layers in the primary list; keep file paths if unique
  const files = filesAll.slice(0, maxFiles);

  // Neighbors: one hop beyond focus, limited
  const expanded = relatedNodeIds(graph, seedIds, depth + 1);
  const neighborIds = new Set(
    [...expanded].filter((id) => !focusIds.has(id)),
  );
  const neighbors = fileRelevanceFromNodes(
    graph,
    neighborIds,
    seeds,
    taskTokens,
  ).slice(0, 8);

  const paths = files.map((f) => f.path);
  const verificationCommands = [
    "bun test",
    paths.some((p) => p.includes("apps/demo"))
      ? "bun test apps/demo"
      : "bun test packages/graph-core",
    "bun run graph:build",
  ];

  return {
    schemaVersion: 1,
    kind: "context-graph.pack",
    generatedAt: new Date().toISOString(),
    task: options.task,
    depth,
    graphCommit: graph.repoCommit,
    staleWarning: options.staleWarning,
    anchors,
    files,
    neighbors,
    nodes,
    edges,
    architectureSummary: architectureSummary(nodes, edges),
    verificationCommands,
    honesty: [
      ...DEFAULT_HONESTY,
      ...(options.staleWarning ? [options.staleWarning] : []),
      ...graph.honesty,
    ],
  };
}

export function formatContextPackMarkdown(pack: ContextPack): string {
  const lines: string[] = [];
  lines.push(`# Agent context pack`);
  lines.push("");
  lines.push(`> Deterministic starting neighborhood — not a substitute for reading code.`);
  lines.push("");
  lines.push(`**Task:** ${pack.task}`);
  lines.push(`**Generated:** ${pack.generatedAt}`);
  lines.push(`**Graph commit:** ${pack.graphCommit}`);
  lines.push(`**Depth:** ${pack.depth}`);
  if (pack.staleWarning) {
    lines.push("");
    lines.push(`⚠️ **Stale warning:** ${pack.staleWarning}`);
  }
  lines.push("");
  lines.push(`## Anchors`);
  lines.push("");
  if (pack.anchors.length === 0) {
    lines.push("_No strong anchors matched. Fall back to repository search._");
  } else {
    for (const a of pack.anchors) {
      lines.push(
        `- \`${a.nodeId}\` — ${a.reason}${a.score != null ? ` (score ${a.score.toFixed(1)})` : ""}`,
      );
    }
  }
  lines.push("");
  lines.push(`## Relevant files`);
  lines.push("");
  for (const f of pack.files) {
    lines.push(`### \`${f.path}\``);
    lines.push(`- **score:** ${f.score.toFixed(2)}`);
    lines.push(`- **layers:** ${f.layers.join(", ")}`);
    lines.push(`- **why:** ${f.reasons.join("; ")}`);
    lines.push("");
  }
  if (pack.neighbors.length > 0) {
    lines.push(`## Neighboring files (one hop outside)`);
    lines.push("");
    for (const f of pack.neighbors) {
      lines.push(`- \`${f.path}\` — ${f.reasons[0] ?? ""}`);
    }
    lines.push("");
  }
  lines.push(`## Relationships`);
  lines.push("");
  for (const e of pack.edges.slice(0, 40)) {
    const approx = e.approximate ? " ≈" : "";
    lines.push(`- ${e.source} —${e.kind}${approx}→ ${e.target}`);
  }
  if (pack.edges.length > 40) {
    lines.push(`- _…${pack.edges.length - 40} more edges_`);
  }
  lines.push("");
  lines.push(`## Architecture summary`);
  lines.push("");
  lines.push(pack.architectureSummary);
  lines.push("");
  lines.push(`## Suggested verification`);
  lines.push("");
  for (const c of pack.verificationCommands) {
    lines.push(`- \`${c}\``);
  }
  lines.push("");
  lines.push(`## Honesty`);
  lines.push("");
  for (const h of pack.honesty) {
    lines.push(`- ${h}`);
  }
  lines.push("");
  return lines.join("\n");
}
