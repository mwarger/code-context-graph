# Five-minute demo script

## Setup (before the audience)

```bash
bun install
bun run graph:build
bun test
# terminal 1
bun run demo
# terminal 2
bun run explorer
```

## Script

### 0:00–0:45 — Product

Open TinyDesk (`http://localhost:5173`). Show ticket list and detail. Point at the **status badge**. Mention the domain is intentionally boring; the stack depth is the point.

### 0:45–2:00 — Graph explorer

Open explorer (`http://localhost:5174`). Search `TicketStatusBadge`. Click the node. Show:

- layer / file / symbol
- incoming (page renders)
- outgoing (hooks / status helpers as linked)

Increase focus depth; note yellow **≈** approximate edges.

### 2:00–3:00 — CLI traversal

```bash
bun run packages/cli/src/index.ts inspect TicketStatusBadge
bun run packages/cli/src/index.ts upstream TicketStatusBadge --depth 3
bun run packages/cli/src/index.ts downstream tickets.getById --depth 2
```

Narrate: same spine as explorer, machine-readable.

### 3:00–4:00 — Context pack

```bash
bun run packages/cli/src/index.ts context "change how ticket status is displayed"
```

Scroll anchors → files + why → relationships → verification. Emphasize: **starting neighborhood**, not full understanding.

### 4:00–4:40 — Contrast with search

On a whiteboard or spare terminal: `rg -i status apps/demo | head` — many false friends (audit events, seed copy, CSS). Graph pack ranks the badge and tokens first.

### 4:40–5:00 — Benchmark honesty

Show `benchmarks/results/pack-scores.json` averages and PROTOCOL. State where graph helps (fan-out, vertical slices) and where search wins (local logic / error strings). Close on the thesis line:

> Deterministic structure first; model reasoning second.
