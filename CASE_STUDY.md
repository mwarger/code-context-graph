# Case study: precomputed software context graphs for coding agents

## 1. The original problem

Coding agents are good at local reasoning and edits once they have the right files. Getting those files is still expensive:

- **Repeated rediscovery.** Every session re-learns that “status” lives in a badge component, a shared token helper, a Convex mutation, and a schema union.
- **Probabilistic search.** `grep status` returns dozens of plausible hits: CSS, seed data, audit events, copy strings, tests.
- **Irrelevant paths.** Larger apps contain parallel modules that *look* related (another “status” in payments, another “User” in analytics).

Agents spend minutes of tool calls establishing a neighborhood that a human maintainer already carries as mental model — and that a static graph can partially compute.

## 2. The hypothesis

Much of the architectural neighborhood for a maintenance task is **structurally knowable** ahead of time:

> If we precompute stack relationships (schema → API → hooks → components → routes), then a task-time context pack can turn discovery into deterministic lookup, reducing search fan-out and giving agents a better starting context.

Importantly, this is **not** “the model understands the whole codebase.” It is the opposite: **do deterministic work deterministically** so the model spends tokens on the change design.

## 3. The implementation

This repository is a minimal research artifact:

| Layer | Implementation |
|-------|----------------|
| Example app | **TinyDesk** — support tickets (users, teams, tickets, comments, tags, audit events) on React + React Router + Convex |
| Graph model | Nodes by layer (`schema`, `api`, `hook`, `component`, `page`, `route`, …); edges (`imports`, `reads_table`, `calls_api`, `renders`, `routes_to`, …) with an `approximate` flag |
| Extraction | Convention-oriented TypeScript/Convex/React scanners (`packages/graph-extract`) — not multi-language program analysis |
| CLI | `build`, `inspect`, `upstream`, `downstream`, `neighborhood`, `context` |
| Pack | Markdown + JSON: anchors, ranked files + reasons, edges, neighbors, verification commands, honesty |
| Explorer | Local React Flow UI over `graph.json` |
| Evaluation | Gold-file tasks + automated precision/recall + live-agent protocol |

Design constraints: small enough to grasp in 10–15 minutes; demoable in ~5; honest about approximate edges.

## 4. What worked

- **Vertical spine recovery.** For symbols like `TicketStatusBadge` or `tickets.getById`, neighborhood walks surface the intended stack path without hand-authored edges.
- **Task anchoring for UI/schema vocabulary.** Phrases like “ticket status displayed” score into badge/status/ticket nodes via deterministic token overlap + light synonyms.
- **Shared pure core.** Pack builders are pure (`graph-core`) and reused by CLI and tests — no hidden server required for agent use.
- **Honesty markers.** Approximate `calls_api` / `renders` edges stay labeled; packs warn they are starting context, not exhaustive truth.
- **Offline demo.** Graph build and offline TinyDesk UI work without a Convex deployment, lowering the cost of reproducing the idea.

Automated pack scores (regenerate with `bun run benchmark:score`) quantify retrieval quality independent of any vendor agent.

## 5. What did not work (or worked less well)

- **Deep semantic intent.** “Make the UX feel calmer” will not anchor well; the graph has structure, not product taste.
- **Logic buried in pure functions.** Task T6 (illegal status transitions) is often solved faster by grepping `isAllowedStatusTransition` or the mutation error string than by graph neighborhood — unless the agent starts from the wrong UI-only path.
- **Missing dynamic edges.** String-built API paths, dependency injection, and runtime route tables are out of scope; static scanners miss them.
- **Noise from file nodes.** Import graphs add many `file` nodes; the explorer defaults to hiding them so demos stay readable.

## 6. False positives and missing edges

**False positives**

- Broad tokens (`user`, `list`) attach extra hooks/pages into packs.
- JSX `renders` edges are approximate: any `<Foo` in a file links exported symbols in that file to `Foo` if it exists as a component node.
- Test files may `tests`-edge to symbols that only appear in strings.

**Missing edges**

- Indirect data flow (props drilled three levels without a hook).
- Convex scheduled functions / HTTP actions not in the demo.
- CSS modules / design tokens outside TypeScript.

Mitigations: mark approximate edges; cap pack size; include neighbors section; document rebuild after refactors.

## 7. How stale graph information is handled

- Graph artifact stores `generatedAt` and `repoCommit` (`sha` or `sha-dirty`).
- CLI context packs attach a **stale warning** when the build was dirty or the artifact is old.
- Packs and README instruct agents to run `context-graph build` when the stack changes.
- **No silent live server** — what you ship in `graph/graph.json` is what you get. Staleness is a documented failure mode, not an invisible bug.

Stale graphs can still help for stable spines; they become harmful after renames. Prefer rebuild in CI or pre-agent hooks (future work).

## 8. Why this is not a replacement for reading code

The graph answers *where related artifacts live* and *how they link by convention*. It does not:

- Verify runtime behavior
- Prove a change is correct
- Encode product requirements
- Replace tests

Agents must still open files, reason about edge cases, and run verification. The pack is a **map**, not a substitute for the territory.

## 9. When normal agent search is actually better

Prefer ordinary search / reading when:

- The bug is **local** and the error string or stack trace already names the file
- The task is **cross-cutting policy** not reflected in stack edges (feature flags, copy, permissions matrices)
- The repository is **tiny** (search is already cheap)
- The graph is **stale** or the stack uses patterns the extractor does not understand
- You need **semantic similarity** (embeddings) rather than structural neighborhood — out of scope for v1

The technique earns its keep when discovery cost dominates: multi-layer features, renames with fan-out, “where is this schema used in the UI?”

## 10. Future possibilities

- **CI-generated graph artifacts** committed or published per main build
- **MCP exposure** — tools: `inspect`, `neighborhood`, `context` for agent hosts
- **IDE integration** — select symbol → copy context pack
- **Task decomposition** — pack per vertical slice for multi-agent runs
- **Architectural drift detection** — fail CI when layer edges violate rules
- **Auth-aware route projections** — filter graph by permissioned surfaces
- **Incremental updates** — re-extract only changed files
- **Optional embeddings** for task→anchor ranking while keeping structure deterministic

## Recurring theme

Structure first, reasoning second. Coding agents should inherit the boring graph, not recompute it with stochastic search every session.

## Lineage note

Themes of explicit state, context isolation, and small deterministic units of work appear in public agent-tooling experiments (see `docs/lineage.md`). The idea of precomputing stack relationships for agent context packs was proven useful in private production work; **this repo reimplements the idea on a synthetic app** and does not include private product code or names.
