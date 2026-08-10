#!/usr/bin/env bun
/**
 * Automated pack quality scorer (no live agent required).
 * For each task: build context pack → precision/recall/F1 vs gold paths.
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildContextPack, type SoftwareGraph } from "@ccg/graph-core";
import { extractSoftwareGraph } from "@ccg/graph-extract";

type Task = {
  id: string;
  title: string;
  prompt: string;
  goldPaths: string[];
  goldSymbols?: string[];
  notes?: string;
};

function normalize(p: string): string {
  return p.replace(/\\/g, "/").replace(/^\.\//, "");
}

function scorePaths(
  predicted: string[],
  gold: string[],
): { precision: number; recall: number; f1: number; hit: string[]; miss: string[]; extra: string[] } {
  const g = new Set(gold.map(normalize));
  const p = [...new Set(predicted.map(normalize))];
  const hit = p.filter((x) => g.has(x));
  // also count basename/suffix matches for re-exports
  const miss = [...g].filter(
    (gpath) =>
      !p.some(
        (pp) =>
          pp === gpath ||
          pp.endsWith("/" + gpath.split("/").pop()) ||
          gpath.endsWith(pp),
      ),
  );
  const strictHit = [...g].filter((gpath) =>
    p.some((pp) => pp === gpath || pp.endsWith(gpath) || gpath.endsWith(pp)),
  );
  const precision = p.length ? strictHit.length / p.length : 0;
  const recall = g.size ? strictHit.length / g.size : 0;
  const f1 =
    precision + recall === 0
      ? 0
      : (2 * precision * recall) / (precision + recall);
  const extra = p.filter(
    (pp) => ! [...g].some((gpath) => pp === gpath || pp.endsWith(gpath) || gpath.endsWith(pp)),
  );
  return { precision, recall, f1, hit: strictHit, miss, extra };
}

function exists(p: string): boolean {
  try {
    readFileSync(p);
    return true;
  } catch {
    return false;
  }
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const tasksDir = path.join(root, "benchmarks", "tasks");
const graphPath = path.join(root, "graph", "graph.json");

let graph: SoftwareGraph;
if (process.argv.includes("--rebuild") || !exists(graphPath)) {
  graph = extractSoftwareGraph({
    workspaceRoot: root,
    appRoot: path.join(root, "apps", "demo"),
  });
  mkdirSync(path.dirname(graphPath), { recursive: true });
  writeFileSync(graphPath, JSON.stringify(graph, null, 2) + "\n");
} else {
  graph = JSON.parse(readFileSync(graphPath, "utf8")) as SoftwareGraph;
}

const tasks: Task[] = readdirSync(tasksDir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(path.join(tasksDir, f), "utf8")) as Task)
  .sort((a, b) => a.id.localeCompare(b.id));

const rows = tasks.map((task) => {
  const pack = buildContextPack(graph, { task: task.prompt, depth: 3, maxFiles: 14 });
  // Score primary pack files only (neighbors are optional hints, not ranked core)
  const predicted = pack.files.map((f) => f.path);
  const s = scorePaths(predicted, task.goldPaths);
  return {
    id: task.id,
    title: task.title,
    precision: Number(s.precision.toFixed(3)),
    recall: Number(s.recall.toFixed(3)),
    f1: Number(s.f1.toFixed(3)),
    predictedCount: predicted.length,
    goldCount: task.goldPaths.length,
    hit: s.hit,
    miss: s.miss,
    anchors: pack.anchors.map((a) => a.nodeId),
    notes: task.notes,
  };
});

const avg = (key: "precision" | "recall" | "f1") =>
  rows.reduce((a, r) => a + r[key], 0) / (rows.length || 1);

const report = {
  generatedAt: new Date().toISOString(),
  graphCommit: graph.repoCommit,
  nodes: graph.stats.nodeCount,
  edges: graph.stats.edgeCount,
  average: {
    precision: Number(avg("precision").toFixed(3)),
    recall: Number(avg("recall").toFixed(3)),
    f1: Number(avg("f1").toFixed(3)),
  },
  tasks: rows,
};

const outDir = path.join(root, "benchmarks", "results");
mkdirSync(outDir, { recursive: true });
writeFileSync(
  path.join(outDir, "pack-scores.json"),
  JSON.stringify(report, null, 2) + "\n",
);

console.log(JSON.stringify(report, null, 2));
console.log(
  `\nAverages — P=${report.average.precision} R=${report.average.recall} F1=${report.average.f1}`,
);
