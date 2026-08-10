# Sample session notes (honest, mixed)

These notes illustrate **how to interpret** results. Automated pack scores are in `pack-scores.json` (regenerate with `bun run benchmark:score`). Live agent timings should be filled via `PROTOCOL.md` rather than invented.

## What automated scoring measures

Pack precision/recall against gold file sets — **no LLM**. This answers: “If an agent trusted the pack, how much of the true surface was already listed?”

## Expected qualitative pattern (hypothesis)

| Task | Graph likely helps? | Why |
|------|---------------------|-----|
| T1 status display | Yes | Clear component + token spine |
| T2 priority E2E | Yes | Schema → API → badge fan-out |
| T3 team default | Partial | Page + hook + query; also easy via `teamId` search |
| T4 comment avatar | Yes | CommentList → UserAvatar |
| T5 rename API | Yes | `calls_api` fan-out |
| T6 transition rule | Mixed | Domain function may be found faster with `grep transition` / error string |

## Anti-goals

- Do not treat high pack F1 as proof that agents are faster without live runs.
- Do not hide tasks where baseline search wins.
- Do not claim the graph “understands” intent — it scores tokens against a precomputed structure.

## Filling live results

1. Run PROTOCOL baseline and graph-assisted sessions.
2. Commit a filled JSON under `benchmarks/results/` with a real `sessionId`.
3. Summarize deltas in `CASE_STUDY.md` without overclaiming.
