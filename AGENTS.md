# AGENTS.md — PromptWars Workspace Constitution

Welcome to the PromptWars build repo. Speed matters in a 3-hour hackathon, **reliability and architectural clarity win**. Follow these rules without exception.

## 1. Core Operating Rules

1. **Graphify First (Context Discipline)**
   - Whenever `graphify-out/graph.json` exists, query the knowledge graph (`graphify query "<question>"`, `graphify path`, or `graphify explain`) **before** reading raw source files.
   - After modifying code files, run `graphify update .` (AST-only, zero LLM cost) so the graph never goes stale.

2. **Spec Before Code (No Cowboy Coding)**
   - **Never touch application code in `src/` until `docs/PRD.md` and `docs/ARCHITECTURE.md` are filled out and aligned.**
   - Keep `docs/TASKS.md` updated as milestones move from Hour 1 -> Hour 2 -> Hour 3.

3. **Modular & Strictly Typed**
   - Organize `src/` into clean, single-responsibility modules (UI, domain logic, AI integration, fallback/mock data, schemas/types).
   - Use strict typing everywhere (TypeScript `strict: true`, Zod/runtime validation on external inputs and AI JSON outputs; zero `any` types).

4. **Demo-Proof Fallback Rule (Zero Stage Crashes)**
   - **Every AI-powered or network-dependent feature MUST have a deterministic fallback or realistic mock payload.**
   - College Wi-Fi, rate limits, or API timeouts must never crash the UI—degrade gracefully and support the hidden Stage Demo Mode (see `.agents/rules/03-demo-resilience.md`).

5. **Log Prompts & Decisions (`docs/PROMPT_LOG.md`)**
   - After every major feature, architectural pivot, or complex prompt session, record the timestamp, phase, prompt strategy, and outcome in `docs/PROMPT_LOG.md` so we have an authentic engineering trail for the judges.

## 2. Repository Map

- `.agents/rules/` — Always-on engineering, UI craft, and demo-resilience rules.
- `.agents/skills/` — On-demand runbooks (`prd-architect`, `gemini-integrator`, `ui-polish-auditor`, `deploy-smoke-test`, `context-sync`).
- `docs/` — Source of truth for `PRD.md`, `ARCHITECTURE.md`, `TASKS.md`, `PROMPT_LOG.md`, and `PITCH.md`.
- `src/` — Application source code (populated only after PRD + Architecture are locked).
- `public/` — Static assets.
- `scripts/` — Setup, verification, and deployment helper scripts.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
