/** Architectural layers in the stack graph. */
export type NodeKind =
  | "schema"
  | "api"
  | "hook"
  | "component"
  | "page"
  | "route"
  | "file"
  | "test"
  | "other";

export type EdgeKind =
  | "defines"
  | "imports"
  | "reads_table"
  | "writes_table"
  | "exposes"
  | "calls_api"
  | "uses_hook"
  | "renders"
  | "routes_to"
  | "tests"
  | "other";

export type GraphNode = {
  id: string;
  kind: NodeKind;
  label: string;
  /** Repo-relative path when known. */
  path?: string;
  /** Symbol name (function, component, table, etc.). */
  symbol?: string;
  layer: NodeKind;
  meta?: Record<string, unknown>;
};

export type GraphEdge = {
  id: string;
  source: string;
  target: string;
  kind: EdgeKind;
  /** True when edge is best-effort static inference, not proven by types. */
  approximate: boolean;
  evidence?: string;
};

export type SoftwareGraph = {
  schemaVersion: 1;
  generatedAt: string;
  /** Git commit or "dirty" / "unknown". */
  repoCommit: string;
  root: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  stats: {
    nodeCount: number;
    edgeCount: number;
    byKind: Partial<Record<NodeKind, number>>;
    byEdgeKind: Partial<Record<EdgeKind, number>>;
  };
  honesty: string[];
};

export type ResolvedAnchor = {
  nodeId: string;
  reason: string;
  source: "node-id" | "path" | "path-basename" | "label" | "symbol" | "task-token";
  score?: number;
  path?: string;
};

export type FileRelevance = {
  path: string;
  score: number;
  reasons: string[];
  nodeIds: string[];
  layers: NodeKind[];
};

export type ContextPack = {
  schemaVersion: 1;
  kind: "context-graph.pack";
  generatedAt: string;
  task: string;
  depth: number;
  graphCommit: string;
  staleWarning?: string;
  anchors: ResolvedAnchor[];
  files: FileRelevance[];
  neighbors: FileRelevance[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  architectureSummary: string;
  verificationCommands: string[];
  honesty: string[];
};

export const DEFAULT_HONESTY = [
  "This graph is a deterministic static approximation of stack relationships.",
  "calls_api and renders edges are pattern-based, not a full typechecker call graph.",
  "The pack is a starting neighborhood, not proof that every relevant file is included.",
  "Always read the code; the graph does not replace reasoning.",
];

export const LAYER_ORDER: NodeKind[] = [
  "route",
  "page",
  "component",
  "hook",
  "api",
  "schema",
  "test",
  "file",
  "other",
];
