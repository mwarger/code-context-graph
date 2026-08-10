# code-context-graph

**Deterministic stack relationships for coding agents.**

Coding agents waste substantial time rediscovering relationships that are already structurally knowable. A lightweight software graph turns repository discovery into a lookup problem and gives agents a much better starting context.

> Do deterministic work deterministically so the model can spend its reasoning budget on the parts that actually require reasoning.

This is a small research demo — not a claim that “AI understands the entire codebase.”

## What you get

| Piece | Role |
|-------|------|
| **TinyDesk** (`apps/demo`) | Boring full-stack ticket app (React + Convex + TypeScript) with a real vertical spine |
| **`context-graph` CLI** | Build graph, inspect nodes, walk upstream/downstream, emit agent context packs |
| **Explorer** (`apps/explorer`) | Clickable graph UI for demos |
| **Benchmarks** | Tasks + automated pack scoring + live-agent protocol |
| **CASE_STUDY.md** | Honest write-up of what helps and what does not |

## Quick start

```bash
bun install
bun run graph:build
bun test
bun run packages/cli/src/index.ts inspect TicketStatusBadge
bun run packages/cli/src/index.ts context "change how ticket status is displayed"
```

Demo UI (offline seed data works without Convex):

```bash
bun run demo
# http://localhost:5173
```

Visual explorer:

```bash
bun run graph:build   # copies graph to explorer public/
bun run explorer
# http://localhost:5174
```

Optional live backend: create a Convex project, set `apps/demo/.env.local` with `VITE_CONVEX_URL`, run `npx convex dev` from `apps/demo`, then `bun run seed` mutation.

## CLI

```bash
context-graph build
context-graph inspect User
context-graph inspect TicketStatusBadge
context-graph upstream TicketStatusBadge --depth 3
context-graph downstream tickets.getById --depth 2
context-graph neighborhood tickets --depth 2
context-graph context "change how ticket status is displayed" --json
context-graph stats
```

Via bun from the repo root:

```bash
bun run packages/cli/src/index.ts <command>
```

### Context pack contents

Markdown + JSON including:

- Anchors (why the task mapped to nodes)
- Relevant files with reasons
- Relationships in the neighborhood
- Neighboring files one hop out
- Architecture summary
- Suggested verification commands
- Honesty / staleness notes

Provider-neutral: paste into Claude Code, Codex, or any agent.

## Five-minute demo

1. Open TinyDesk (list + detail, status badge).
2. Explorer: search `TicketStatusBadge`, click the node.
3. Walk upstream/downstream (UI or CLI).
4. Run `context "change how ticket status is displayed"`.
5. Contrast with raw search fan-out.
6. Show `benchmarks/results/pack-scores.json` + protocol.

Detailed script: [docs/demo-script.md](docs/demo-script.md).

## Architecture (tiny)

```text
schema (Convex tables)
  → api (queries/mutations)
  → hook (React Convex hooks)
  → component / page
  → route
```

Static extraction records imports, table refs, `api.*` usage, JSX renders, and route tables into `graph/graph.json`. Approximate edges are marked.

See [docs/architecture.md](docs/architecture.md).

## Benchmark

```bash
bun run benchmark:score
```

Live agent comparison protocol: [benchmarks/PROTOCOL.md](benchmarks/PROTOCOL.md).

## Philosophy & lineage

Public agent-tooling themes (explicit state, context isolation, small units, deterministic orchestration) informed this demo — see [docs/lineage.md](docs/lineage.md). A private production technique of precomputing stack graphs for agent context inspired the experiment; **this repository is a fresh synthetic demo**, not a port of private code.

## Docs

- [CASE_STUDY.md](CASE_STUDY.md) — full experiment narrative
- [AGENTS.md](AGENTS.md) — how agents should use packs
- [docs/architecture.md](docs/architecture.md)
- [docs/demo-script.md](docs/demo-script.md)
- [docs/lineage.md](docs/lineage.md)

## License

MIT
