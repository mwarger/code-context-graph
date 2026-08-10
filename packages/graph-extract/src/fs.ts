import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const SKIP_DIRS = new Set([
  "node_modules",
  "dist",
  ".git",
  ".convex",
  "coverage",
  ".turbo",
]);

export function walkFiles(root: string, exts = [".ts", ".tsx"]): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const name of entries) {
      if (SKIP_DIRS.has(name)) continue;
      const full = path.join(dir, name);
      let st;
      try {
        st = statSync(full);
      } catch {
        continue;
      }
      if (st.isDirectory()) walk(full);
      else if (exts.some((e) => name.endsWith(e)) && !name.endsWith(".d.ts")) {
        out.push(full);
      }
    }
  };
  walk(root);
  return out;
}

export function readText(file: string): string {
  return readFileSync(file, "utf8");
}

export function toPosix(p: string): string {
  return p.split(path.sep).join("/");
}

export function repoRelative(workspaceRoot: string, absolute: string): string {
  return toPosix(path.relative(workspaceRoot, absolute));
}
