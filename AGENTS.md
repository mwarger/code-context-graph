# Agent notes for code-context-graph

## What this repo is

A research demo of **precomputed software context graphs** for coding agents. Prefer deterministic graph lookup over rediscovering the TinyDesk stack from scratch.

## First steps for any task

1. If `graph/graph.json` is missing or you changed stack files, run:

   ```bash
   bun run graph:build
   ```

2. Generate a starting pack:

   ```bash
   bun run packages/cli/src/index.ts context "<your task>"
   ```

3. Read the listed files. Treat approximate edges (`≈`) as hints, not proof.

4. Implement the change. Run:

   ```bash
   bun test
   ```

## Do not

- Assume the pack is complete
- Skip reading code because a file was listed
- Copy private production systems into this demo
- Position fixes as “the model understands the whole repo”

## Stack map (TinyDesk)

- Schema: `apps/demo/convex/schema.ts`
- APIs: `apps/demo/convex/*.ts`
- Shared domain: `apps/demo/shared/status.ts`
- Hooks: `apps/demo/src/hooks/`
- Components: `apps/demo/src/components/`
- Pages / routes: `apps/demo/src/pages/`, `apps/demo/src/routes.tsx`

## Benchmarks

See `benchmarks/PROTOCOL.md`. Do not engineer the app solely to make graph-assisted runs win.
