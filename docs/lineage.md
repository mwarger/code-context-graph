# Lineage and inspiration

## Public agent tooling themes

These public projects explore how to run coding agents with less chaos:

| Project | Themes carried into this demo |
|---------|--------------------------------|
| [mwarger/super-ralph](https://github.com/mwarger/super-ralph) | Strategy vs execution split; fat, self-contained work units; vertical slices |
| [mwarger/forge](https://github.com/mwarger/forge) | Explicit on-disk state; context firewalling; dumb runners + rich artifacts |
| [mwarger/ralph-crispies](https://github.com/mwarger/ralph-crispies) | Fresh context per unit of work; state files as the handoff API |

**What transferred**

- Prefer **artifacts** (graph JSON, context packs) over hidden conversational memory
- Prefer **scoped context** over dumping the repo into the prompt
- Prefer **deterministic steps** (extract → lookup → pack) before stochastic search
- Stay **provider-neutral** (Claude Code, Codex, or others)

**What did not transfer**

- Bead runners, overseers, or full SDLC loops
- Autonomous multi-agent orchestration
- Any claim that those repos implement software context graphs

## Private production technique (unnamed)

In private production systems, precomputing relationships across a stack (schema concepts through APIs to UI routes) and generating agent-facing context bundles reduced rediscovery time for maintenance work.

This repository **reimplements that idea** as a small public research demo:

- Synthetic domain (TinyDesk)
- Fresh code
- Explicit non-goals and honesty about approximate edges

Public docs **must not** name private products, schemas, or internal tool identifiers.

## Positioning

`code-context-graph` is a **research artifact** to prove or disprove whether lightweight structural graphs help agent discovery — not a platform, not a full static analysis product, and not “AI that understands your monorepo.”
