# Benchmark protocol (baseline vs graph-assisted)

This protocol compares **repository search alone** with **context-graph packs** on the same maintenance tasks. It is intentionally simple and provider-neutral.

## Prerequisites

```bash
bun install
bun run graph:build
bun run benchmark:score   # automated pack precision/recall
```

Automated scoring does **not** require a coding agent. Live agent runs are optional but recommended for CASE_STUDY anecdotes.

## Tasks

Task definitions live in `benchmarks/tasks/*.json`:

| ID | Intent |
|----|--------|
| T1 | Change status display |
| T2 | Add priority level end-to-end |
| T3 | Default list to user team |
| T4 | Comment avatar sizing |
| T5 | Rename `tickets.getById` |
| T6 | Status transition rule bug |

Each file has `prompt`, `goldPaths`, and optional notes.

## Conditions

### Baseline

Give the agent **only**:

1. The task `prompt`
2. Repository access to this checkout
3. `AGENTS.md` / `README.md` if the agent loads them by default

Do **not** paste a context pack. Do not point at specific files.

### Graph-assisted

Give the same class of agent:

1. The task `prompt`
2. The markdown output of:

```bash
bun run packages/cli/src/index.ts context "<prompt from task>" --depth 2
```

3. Optionally the JSON twin (`--json`)

Still allow full repository access — the pack is a **starting neighborhood**, not a sandbox.

## What to measure

For each task × condition, record:

| Metric | How |
|--------|-----|
| Time to first correct gold file | Stopwatch / transcript timestamps until agent opens a gold path |
| Tool/search calls until surface found | Count `grep`/`glob`/`find`/`ls` style tools before first gold file read |
| Files inspected | Unique file reads before first gold file |
| Tokens | Provider usage if available; else omit |
| Correct architectural surface? | Yes if agent identifies ≥50% of gold paths or the primary gold symbol before implementing |
| Notes | Surprises, wrong paths, pack misses |

Stop the “discovery” clock when the agent has named the correct surface (or after 10 minutes). Implementation quality is out of scope for the discovery benchmark.

## Fairness rules

- Same model tier for both conditions when possible
- Fresh session per run (no leftover context)
- Do not tune gold sets after seeing agent failures unless you document the change
- If the pack is wrong, record it — negative results are valuable
- Rebuild the graph before graph-assisted runs: `bun run graph:build`

## Results template

Copy `benchmarks/results/template.json` per session:

```json
{
  "sessionId": "YYYY-MM-DD-agent-name",
  "agent": "claude-code | codex | other",
  "model": "",
  "graphCommit": "",
  "runs": [
    {
      "taskId": "T1",
      "condition": "baseline",
      "secondsToFirstGoldFile": 0,
      "toolCallsUntilGold": 0,
      "filesInspectedUntilGold": 0,
      "tokens": null,
      "surfaceFound": true,
      "notes": ""
    }
  ]
}
```

## Automated companion metric

```bash
bun run benchmark:score
```

Writes `benchmarks/results/pack-scores.json` with precision/recall/F1 of packs vs gold paths. This measures **retrieval quality of the graph**, not agent behavior.

Interpret together:

- High pack F1 + faster agent discovery → technique helps
- High pack F1 + no agent speedup → pack format/usability issue
- Low pack F1 → extraction/anchors weak for that task class
