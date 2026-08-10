# Architecture

## Repository layout

```text
apps/demo          TinyDesk example product
apps/explorer      Graph visualizer
packages/graph-core    Pure types, BFS, context packs
packages/graph-extract Static scanners
packages/cli           context-graph CLI
benchmarks/            Tasks, harness, results
graph/graph.json       Generated artifact
```

## TinyDesk layers

```text
route  →  page  →  component  →  hook  →  api  →  schema
```

Example spine:

```text
route:/tickets/:ticketId
  → page:TicketDetailPage
  → component:TicketStatusBadge
  → (status tokens in shared/status.ts)
  → hook:useTicket
  → api:tickets.getById
  → schema:tickets
```

Status transitions are shared pure functions used by both `StatusSelect` (UI) and `tickets.updateStatus` (mutation).

## Graph artifact

`SoftwareGraph` (`packages/graph-core`):

- `nodes[]` — id, kind/layer, label, path, symbol, meta
- `edges[]` — source, target, kind, `approximate`, evidence
- `stats`, `honesty`, `repoCommit`, `generatedAt`

### Edge certainty

| Kind | Typical certainty |
|------|-------------------|
| `defines`, `imports`, `routes_to` | high |
| `reads_table` / `writes_table` | medium–high (string/table refs) |
| `calls_api`, `renders` | approximate (pattern scan) |
| `uses_hook`, `tests` | medium |

## Extraction pipeline

1. Walk `apps/demo` for `.ts` / `.tsx`
2. Parse Convex `defineTable` → schema nodes
3. Parse `export const x = query|mutation|action` → api nodes + table string refs
4. Resolve relative imports → `imports`
5. Scan `api.module.fn` in `src/` → `calls_api`
6. Export heuristics → hooks/components/pages
7. Route `path:` + `element:` → `routes_to`
8. JSX tags → approximate `renders`
9. Emit JSON (+ copy to explorer public)

No full typechecker call graph. Optimized for a convincing TypeScript demo.

## Context pack algorithm

1. Tokenize task; drop stopwords; expand light synonyms
2. Score nodes by token overlap + layer boost
3. Take top anchors
4. Undirected BFS neighborhood (depth default 2)
5. Rank files by layer weight × inverse hop × edge certainty
6. Emit markdown + JSON with honesty + verification commands

## Explorer

Loads `/graph.json`. Layers as columns; click selects; focus BFS dims the rest; detail pane shows in/out edges.

## Non-goals

Multi-language analysis, production multi-tenant graph service, embeddings (v1), MCP (documented future only).
