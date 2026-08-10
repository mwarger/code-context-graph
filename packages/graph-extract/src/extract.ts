import path from "node:path";
import { execSync } from "node:child_process";
import {
  computeStats,
  DEFAULT_HONESTY,
  type EdgeKind,
  type GraphEdge,
  type GraphNode,
  type NodeKind,
  type SoftwareGraph,
} from "@ccg/graph-core";
import { readText, repoRelative, walkFiles } from "./fs.js";

export type ExtractOptions = {
  workspaceRoot: string;
  /** Absolute or workspace-relative path to demo app root (contains convex/ and src/). */
  appRoot: string;
};

function nodeId(kind: NodeKind, name: string): string {
  return `${kind}:${name}`;
}

function edgeId(
  source: string,
  target: string,
  kind: string,
): string {
  return `${source}->${target}:${kind}`;
}

function gitCommit(root: string): string {
  try {
    const sha = execSync("git rev-parse --short HEAD", {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    const dirty = execSync("git status --porcelain", {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return dirty ? `${sha}-dirty` : sha;
  } catch {
    return "unknown";
  }
}

function resolveImport(
  fromFile: string,
  spec: string,
  appRoot: string,
): string | null {
  if (!spec.startsWith(".")) return null;
  const base = path.resolve(path.dirname(fromFile), spec);
  const candidates = [
    base,
    base + ".ts",
    base + ".tsx",
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ];
  for (const c of candidates) {
    try {
      readText(c);
      return c;
    } catch {
      // continue
    }
  }
  // still return normalized path for linking even if missing
  if (base.startsWith(appRoot)) return base + ".ts";
  return null;
}

export function extractSoftwareGraph(options: ExtractOptions): SoftwareGraph {
  const workspaceRoot = path.resolve(options.workspaceRoot);
  const appRoot = path.isAbsolute(options.appRoot)
    ? options.appRoot
    : path.join(workspaceRoot, options.appRoot);

  const nodes = new Map<string, GraphNode>();
  const edges = new Map<string, GraphEdge>();

  const addNode = (n: GraphNode) => {
    if (!nodes.has(n.id)) nodes.set(n.id, n);
  };
  const addEdge = (
    source: string,
    target: string,
    kind: EdgeKind,
    approximate: boolean,
    evidence?: string,
  ) => {
    if (!nodes.has(source) || !nodes.has(target)) return;
    const id = edgeId(source, target, kind);
    if (edges.has(id)) return;
    edges.set(id, { id, source, target, kind, approximate, evidence });
  };

  const files = walkFiles(appRoot);
  const rel = (abs: string) => repoRelative(workspaceRoot, abs);

  // --- Schema tables ---
  const schemaFile = files.find((f) => /convex\/schema\.ts$/.test(rel(f)));
  const tableNames: string[] = [];
  if (schemaFile) {
    const text = readText(schemaFile);
    const schemaRel = rel(schemaFile);
    for (const m of text.matchAll(/(\w+)\s*:\s*defineTable\s*\(/g)) {
      const name = m[1]!;
      tableNames.push(name);
      addNode({
        id: nodeId("schema", name),
        kind: "schema",
        label: name,
        layer: "schema",
        path: schemaRel,
        symbol: name,
        meta: { source: "defineTable" },
      });
    }
    addNode({
      id: nodeId("file", schemaRel),
      kind: "file",
      label: path.basename(schemaRel),
      layer: "file",
      path: schemaRel,
    });
    for (const t of tableNames) {
      addEdge(
        nodeId("file", schemaRel),
        nodeId("schema", t),
        "defines",
        false,
        "defineTable",
      );
    }
  }

  // --- Convex API modules ---
  const convexFiles = files.filter(
    (f) =>
      rel(f).includes("/convex/") &&
      !rel(f).endsWith("schema.ts") &&
      !rel(f).includes("_generated") &&
      !rel(f).endsWith("convex.config.ts"),
  );

  const apiSymbols: Array<{ id: string; module: string; name: string; path: string }> =
    [];

  for (const file of convexFiles) {
    const text = readText(file);
    const fileRel = rel(file);
    const moduleName = path.basename(file, path.extname(file));
    addNode({
      id: nodeId("file", fileRel),
      kind: "file",
      label: path.basename(fileRel),
      layer: "file",
      path: fileRel,
    });

    // export const foo = query({ ... }) or mutation/action
    const exportRe =
      /export\s+const\s+(\w+)\s*=\s*(query|mutation|action)\s*\(/g;
    for (const m of text.matchAll(exportRe)) {
      const name = m[1]!;
      const fnKind = m[2]!;
      const apiName = `${moduleName}.${name}`;
      const id = nodeId("api", apiName);
      addNode({
        id,
        kind: "api",
        label: apiName,
        layer: "api",
        path: fileRel,
        symbol: name,
        meta: { convexKind: fnKind, module: moduleName },
      });
      addEdge(nodeId("file", fileRel), id, "defines", false, fnKind);
      apiSymbols.push({ id, module: moduleName, name, path: fileRel });

      // table refs: ctx.db.query("tickets") or .get / insert / patch / delete on tables
      for (const tm of text.matchAll(
        /(?:ctx\.db\.(?:query|get|insert|patch|replace|delete)\s*\(\s*["'](\w+)["'])|(?:["'](\w+)["']\s*,)/g,
      )) {
        const table = tm[1] || tm[2];
        if (!table || !tableNames.includes(table)) continue;
        const isWrite =
          /insert|patch|replace|delete|update/i.test(text.slice(Math.max(0, (tm.index ?? 0) - 40), (tm.index ?? 0) + 20));
        addEdge(
          id,
          nodeId("schema", table),
          isWrite ? "writes_table" : "reads_table",
          false,
          tm[0],
        );
        addEdge(
          id,
          nodeId("schema", table),
          "exposes",
          false,
          "handler uses table",
        );
      }

      // Also match .query(tableName) style with identifier from schema
      for (const t of tableNames) {
        if (new RegExp(`["']${t}["']`).test(text)) {
          const writeHint = new RegExp(
            `(insert|patch|replace|delete)\\(\\s*["']${t}["']`,
          ).test(text);
          addEdge(
            id,
            nodeId("schema", t),
            writeHint ? "writes_table" : "reads_table",
            false,
            `string ref ${t}`,
          );
        }
      }
    }
  }

  // --- Frontend + shared domain files: hooks, components, pages, routes, helpers ---
  const srcFiles = files.filter(
    (f) =>
      rel(f).includes("/src/") ||
      rel(f).includes("/shared/"),
  );

  type FrontendSymbol = {
    id: string;
    kind: NodeKind;
    name: string;
    path: string;
  };
  const frontendSymbols: FrontendSymbol[] = [];

  for (const file of srcFiles) {
    const text = readText(file);
    const fileRel = rel(file);
    const base = path.basename(fileRel);
    const isTest = /\.test\.(t|j)sx?$/.test(base);
    const dirHint = fileRel.includes("/hooks/")
      ? "hook"
      : fileRel.includes("/pages/")
        ? "page"
        : fileRel.includes("/components/")
          ? "component"
          : fileRel.includes("routes")
            ? "route"
            : "file";

    addNode({
      id: nodeId(isTest ? "test" : "file", fileRel),
      kind: isTest ? "test" : "file",
      label: base,
      layer: isTest ? "test" : "file",
      path: fileRel,
    });

    // export function Name / export const Name / export type Name
    const exportFns = [
      ...text.matchAll(/export\s+function\s+(\w+)/g),
      ...text.matchAll(/export\s+const\s+(\w+)\s*=/g),
    ];

    for (const m of exportFns) {
      const name = m[1]!;
      if (name === "default") continue;
      let kind: NodeKind = "other";
      if (isTest) kind = "test";
      else if (name.startsWith("use") && name.length > 3) kind = "hook";
      else if (dirHint === "page" || /Page$/.test(name)) kind = "page";
      else if (/^[A-Z]/.test(name) && (dirHint === "component" || /\.tsx$/.test(file)))
        kind = "component";
      else if (dirHint === "route") kind = "file";
      else if (/^[A-Z]/.test(name) && /\.tsx$/.test(file)) kind = "component";
      else if (
        fileRel.includes("/shared/") ||
        fileRel.includes("/lib/")
      ) {
        // Domain helpers (statusTone, isAllowedStatusTransition, …)
        kind = "other";
        const id = nodeId("other", name);
        addNode({
          id,
          kind: "other",
          label: name,
          layer: "other",
          path: fileRel,
          symbol: name,
          meta: { domainHelper: true },
        });
        addEdge(
          nodeId(isTest ? "test" : "file", fileRel),
          id,
          "defines",
          false,
          "export",
        );
        continue;
      } else continue;

      if (kind === "other" || kind === "file") continue;

      const id = nodeId(kind, name);
      addNode({
        id,
        kind,
        label: name,
        layer: kind,
        path: fileRel,
        symbol: name,
      });
      addEdge(
        nodeId(isTest ? "test" : "file", fileRel),
        id,
        "defines",
        false,
        "export",
      );
      frontendSymbols.push({ id, kind, name, path: fileRel });
    }

    // Route paths: path: "/tickets/:id"
    for (const m of text.matchAll(/path\s*:\s*["'`]([^"'`]+)["'`]/g)) {
      const routePath = m[1]!;
      if (!routePath.startsWith("/")) continue;
      const id = nodeId("route", routePath);
      addNode({
        id,
        kind: "route",
        label: routePath,
        layer: "route",
        path: fileRel,
        symbol: routePath,
      });
      // element: <TicketDetailPage /> or Component: TicketDetailPage
      const window = text.slice(
        Math.max(0, (m.index ?? 0) - 80),
        (m.index ?? 0) + 200,
      );
      const el =
        window.match(/element\s*:\s*<(\w+)/) ||
        window.match(/Component\s*:\s*(\w+)/) ||
        text.match(new RegExp(`path:\\s*["'\`]${routePath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["'\`][\\s\\S]{0,120}?element:\\s*<(\\w+)`));
      if (el?.[1]) {
        const pageName = el[1];
        const pageId = nodeId("page", pageName);
        // ensure page node exists
        if (!nodes.has(pageId)) {
          addNode({
            id: pageId,
            kind: "page",
            label: pageName,
            layer: "page",
            path: fileRel,
            symbol: pageName,
          });
        }
        addEdge(id, pageId, "routes_to", false, `path ${routePath}`);
      }
    }
  }

  // --- Imports between files ---
  for (const file of files) {
    const text = readText(file);
    const fileRel = rel(file);
    const fromFileId = nodeId(
      /\.test\.(t|j)sx?$/.test(fileRel) ? "test" : "file",
      fileRel,
    );
    if (!nodes.has(fromFileId)) {
      addNode({
        id: fromFileId,
        kind: /\.test\./.test(fileRel) ? "test" : "file",
        label: path.basename(fileRel),
        layer: /\.test\./.test(fileRel) ? "test" : "file",
        path: fileRel,
      });
    }

    for (const m of text.matchAll(
      /import\s+(?:type\s+)?(?:[^'";]+?\s+from\s+)?["']([^"']+)["']/g,
    )) {
      const spec = m[1]!;
      const resolved = resolveImport(file, spec, appRoot);
      if (!resolved) continue;
      const toRel = rel(resolved);
      const toId = nodeId(
        /\.test\./.test(toRel) ? "test" : "file",
        toRel,
      );
      if (!nodes.has(toId)) {
        addNode({
          id: toId,
          kind: "file",
          label: path.basename(toRel),
          layer: "file",
          path: toRel,
        });
      }
      addEdge(fromFileId, toId, "imports", false, spec);
    }
  }

  // --- API usage: api.module.fn ---
  for (const file of srcFiles) {
    const text = readText(file);
    const fileRel = rel(file);
    for (const m of text.matchAll(/\bapi\.(\w+)\.(\w+)/g)) {
      const module = m[1]!;
      const fn = m[2]!;
      const apiId = nodeId("api", `${module}.${fn}`);
      if (!nodes.has(apiId)) continue;

      // Prefer linking from exported symbols in this file
      const localSymbols = frontendSymbols.filter((s) => s.path === fileRel);
      if (localSymbols.length === 0) {
        const fileId = nodeId("file", fileRel);
        addEdge(fileId, apiId, "calls_api", true, m[0]);
      } else {
        for (const s of localSymbols) {
          addEdge(s.id, apiId, "calls_api", true, m[0]);
        }
      }
    }

    // uses_hook: useX( in components
    for (const m of text.matchAll(/\b(use[A-Z]\w*)\s*\(/g)) {
      const hookName = m[1]!;
      const hookId = nodeId("hook", hookName);
      if (!nodes.has(hookId)) continue;
      const local = frontendSymbols.filter(
        (s) => s.path === fileRel && s.kind !== "hook",
      );
      for (const s of local) {
        addEdge(s.id, hookId, "uses_hook", false, m[0]);
      }
    }

    // renders: <ComponentName
    for (const m of text.matchAll(/<([A-Z]\w*)\b/g)) {
      const child = m[1]!;
      const childId = nodeId("component", child);
      const pageId = nodeId("page", child);
      const target = nodes.has(childId)
        ? childId
        : nodes.has(pageId)
          ? pageId
          : null;
      if (!target) continue;
      const local = frontendSymbols.filter(
        (s) => s.path === fileRel && s.name !== child,
      );
      for (const s of local) {
        addEdge(s.id, target, "renders", true, `<${child}`);
      }
    }
  }

  // Tests edge: test file imports / names
  for (const file of files.filter((f) => /\.test\.(t|j)sx?$/.test(f))) {
    const fileRel = rel(file);
    const testId = nodeId("test", fileRel);
    const text = readText(file);
    for (const s of frontendSymbols) {
      if (text.includes(s.name)) {
        addEdge(testId, s.id, "tests", true, s.name);
      }
    }
  }

  const nodeList = [...nodes.values()];
  const edgeList = [...edges.values()];

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    repoCommit: gitCommit(workspaceRoot),
    root: repoRelative(workspaceRoot, appRoot) || ".",
    nodes: nodeList,
    edges: edgeList,
    stats: computeStats(nodeList, edgeList),
    honesty: [
      ...DEFAULT_HONESTY,
      "Extraction uses TypeScript/Convex/React conventions (regex + import resolution), not full program analysis.",
    ],
  };
}
