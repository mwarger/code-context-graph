#!/usr/bin/env bun
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildContextPack,
  directedWalk,
  findNodesByQuery,
  formatContextPackMarkdown,
  indexNodes,
  relatedNodeIds,
  subgraph,
  type SoftwareGraph,
} from "@ccg/graph-core";
import { extractSoftwareGraph } from "@ccg/graph-extract";

function workspaceRoot(): string {
  // packages/cli/src -> repo root
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
}

function defaultGraphPath(root: string): string {
  return path.join(root, "graph", "graph.json");
}

function defaultAppRoot(root: string): string {
  return path.join(root, "apps", "demo");
}

function loadGraph(graphPath: string): SoftwareGraph {
  if (!existsSync(graphPath)) {
    throw new Error(
      `Graph not found at ${graphPath}. Run: context-graph build`,
    );
  }
  return JSON.parse(readFileSync(graphPath, "utf8")) as SoftwareGraph;
}

function argValue(args: string[], flag: string): string | undefined {
  const pref = `${flag}=`;
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a.startsWith(pref)) return a.slice(pref.length);
    if (a === flag && args[i + 1] && !args[i + 1]!.startsWith("-")) {
      return args[i + 1];
    }
  }
  return undefined;
}

function hasFlag(args: string[], flag: string): boolean {
  return args.includes(flag);
}

function positionals(args: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a.startsWith("-")) {
      if (!a.includes("=") && args[i + 1] && !args[i + 1]!.startsWith("-")) {
        i += 1;
      }
      continue;
    }
    out.push(a);
  }
  return out;
}

function printHelp(): void {
  console.log(`context-graph — deterministic software context for coding agents

Usage:
  context-graph build [--root apps/demo] [--out graph/graph.json]
  context-graph inspect <symbol|path|nodeId>
  context-graph upstream <anchor> [--depth 2]
  context-graph downstream <anchor> [--depth 2]
  context-graph neighborhood <anchor> [--depth 2]
  context-graph context "<task>" [--depth 2] [--json] [--out path]
  context-graph stats

Philosophy: do deterministic work deterministically so models spend
reasoning budget on the change, not architecture archaeology.
`);
}

function staleWarning(graph: SoftwareGraph, graphPath: string): string | undefined {
  try {
    const mtime = statSync(graphPath).mtimeMs;
    const ageHours = (Date.now() - mtime) / (1000 * 60 * 60);
    if (graph.repoCommit.endsWith("-dirty")) {
      return "Working tree was dirty when the graph was built; rebuild after commits for accuracy.";
    }
    if (ageHours > 24) {
      return `Graph artifact is ${ageHours.toFixed(0)}h old; run context-graph build if the stack changed.`;
    }
  } catch {
    // ignore
  }
  return undefined;
}

function cmdBuild(args: string[]): void {
  const root = workspaceRoot();
  const appRel = argValue(args, "--root") ?? "apps/demo";
  const outRel = argValue(args, "--out") ?? "graph/graph.json";
  const outPath = path.isAbsolute(outRel) ? outRel : path.join(root, outRel);
  const appRoot = path.isAbsolute(appRel) ? appRel : path.join(root, appRel);

  const graph = extractSoftwareGraph({ workspaceRoot: root, appRoot });
  mkdirSync(path.dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(graph, null, 2) + "\n");

  // Explorer convenience copy
  const explorerPublic = path.join(root, "apps", "explorer", "public", "graph.json");
  try {
    mkdirSync(path.dirname(explorerPublic), { recursive: true });
    writeFileSync(explorerPublic, JSON.stringify(graph, null, 2) + "\n");
  } catch {
    // optional
  }

  console.log(`Wrote ${path.relative(root, outPath)}`);
  console.log(
    `nodes=${graph.stats.nodeCount} edges=${graph.stats.edgeCount} commit=${graph.repoCommit}`,
  );
  console.log("byKind:", JSON.stringify(graph.stats.byKind));
}

function resolveAnchor(graph: SoftwareGraph, query: string): string[] {
  const nodes = findNodesByQuery(graph, query);
  return nodes.map((n) => n.id);
}

function printNodes(
  graph: SoftwareGraph,
  ids: Set<string>,
  title: string,
): void {
  const idx = indexNodes(graph);
  console.log(title);
  console.log("---");
  const ordered = [...ids]
    .map((id) => idx.get(id))
    .filter(Boolean)
    .sort((a, b) => a!.kind.localeCompare(b!.kind) || a!.label.localeCompare(b!.label));
  for (const n of ordered) {
    console.log(
      `${n!.kind.padEnd(10)} ${n!.label.padEnd(28)} ${n!.path ?? ""}`,
    );
  }
  console.log(`\n(${ordered.length} nodes)`);
}

function cmdInspect(args: string[]): void {
  const root = workspaceRoot();
  const graphPath = argValue(args, "--graph")
    ? path.resolve(root, argValue(args, "--graph")!)
    : defaultGraphPath(root);
  const graph = loadGraph(graphPath);
  const q = positionals(args)[0];
  if (!q) {
    console.error("inspect requires a symbol, path, or node id");
    process.exit(1);
  }
  const nodes = findNodesByQuery(graph, q);
  if (nodes.length === 0) {
    console.error(`No nodes matched: ${q}`);
    process.exit(1);
  }
  const idx = indexNodes(graph);
  for (const n of nodes.slice(0, 15)) {
    console.log(`\n# ${n.id}`);
    console.log(`  kind:   ${n.kind}`);
    console.log(`  label:  ${n.label}`);
    console.log(`  path:   ${n.path ?? "(none)"}`);
    console.log(`  symbol: ${n.symbol ?? "(none)"}`);
    const incoming = graph.edges.filter((e) => e.target === n.id);
    const outgoing = graph.edges.filter((e) => e.source === n.id);
    console.log("  incoming:");
    for (const e of incoming.slice(0, 20)) {
      const s = idx.get(e.source);
      console.log(
        `    ${e.kind}${e.approximate ? "≈" : ""} ← ${s?.label ?? e.source}`,
      );
    }
    console.log("  outgoing:");
    for (const e of outgoing.slice(0, 20)) {
      const t = idx.get(e.target);
      console.log(
        `    ${e.kind}${e.approximate ? "≈" : ""} → ${t?.label ?? e.target}`,
      );
    }
  }
}

function cmdWalk(
  args: string[],
  mode: "upstream" | "downstream" | "neighborhood",
): void {
  const root = workspaceRoot();
  const graphPath = defaultGraphPath(root);
  const graph = loadGraph(graphPath);
  const q = positionals(args)[0];
  if (!q) {
    console.error(`${mode} requires an anchor`);
    process.exit(1);
  }
  const depth = Number(argValue(args, "--depth") ?? "2");
  const seeds = resolveAnchor(graph, q);
  if (seeds.length === 0) {
    console.error(`No nodes matched: ${q}`);
    process.exit(1);
  }
  const ids =
    mode === "neighborhood"
      ? relatedNodeIds(graph, seeds, depth)
      : directedWalk(graph, seeds, mode, depth);
  printNodes(graph, ids, `${mode} of ${seeds.join(", ")} (depth ${depth})`);
  const { edges } = subgraph(graph, ids);
  console.log("\nedges:");
  for (const e of edges.slice(0, 50)) {
    console.log(
      `  ${e.source} -[${e.kind}${e.approximate ? "≈" : ""}]-> ${e.target}`,
    );
  }
}

function cmdContext(args: string[]): void {
  const root = workspaceRoot();
  const graphPath = defaultGraphPath(root);
  const graph = loadGraph(graphPath);
  const task =
    positionals(args).join(" ") ||
    argValue(args, "--task") ||
    "";
  if (!task) {
    console.error('context requires a task string, e.g. context "change status display"');
    process.exit(1);
  }
  const depth = Number(argValue(args, "--depth") ?? "3");
  const pack = buildContextPack(graph, {
    task,
    depth,
    staleWarning: staleWarning(graph, graphPath),
  });

  const asJson = hasFlag(args, "--json");
  const out = argValue(args, "--out");
  const body = asJson
    ? JSON.stringify(pack, null, 2) + "\n"
    : formatContextPackMarkdown(pack);

  if (out) {
    const outPath = path.isAbsolute(out) ? out : path.join(root, out);
    mkdirSync(path.dirname(outPath), { recursive: true });
    writeFileSync(outPath, body);
    // always also write json twin when writing md
    if (!asJson) {
      writeFileSync(
        outPath.replace(/\.md$/i, "") + ".json",
        JSON.stringify(pack, null, 2) + "\n",
      );
    }
    console.error(`Wrote ${path.relative(root, outPath)}`);
  }
  process.stdout.write(body);
  if (!body.endsWith("\n")) process.stdout.write("\n");
}

function cmdStats(): void {
  const root = workspaceRoot();
  const graph = loadGraph(defaultGraphPath(root));
  console.log(JSON.stringify({ ...graph.stats, commit: graph.repoCommit, generatedAt: graph.generatedAt, honesty: graph.honesty }, null, 2));
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  const rest = argv.slice(1);

  if (!cmd || cmd === "-h" || cmd === "--help" || cmd === "help") {
    printHelp();
    return;
  }

  switch (cmd) {
    case "build":
      cmdBuild(rest);
      break;
    case "inspect":
      cmdInspect(rest);
      break;
    case "upstream":
      cmdWalk(rest, "upstream");
      break;
    case "downstream":
      cmdWalk(rest, "downstream");
      break;
    case "neighborhood":
      cmdWalk(rest, "neighborhood");
      break;
    case "context":
      cmdContext(rest);
      break;
    case "stats":
      cmdStats();
      break;
    default:
      console.error(`Unknown command: ${cmd}`);
      printHelp();
      process.exit(1);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
