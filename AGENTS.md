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

## 3. Feature → Code Map (for reviewers and agents)

| Feature | Entry points | How it works |
| --- | --- | --- |
| **Citizen SOS intake (save before AI)** | `src/components/CitizenIntake.tsx`, `src/app/api/incidents/route.ts`, `src/lib/incidents.ts` | The Zod-validated report is written to SQLite before any AI call. It returns a `CNV-XXXXXX` reference (`referenceFor`) and a private `/track/[token]` link whose SHA-256 hash is the only thing stored. |
| **Voice SOS (Tamil, Tanglish, English)** | `src/components/VoiceIntakeControls.tsx`, `src/components/voice-note.ts`, `src/app/api/audio-triage/route.ts` | Web Speech for live dictation. Recorded clips go to Gemini multimodal transcription. Falls back to typed input when unavailable. |
| **Private citizen tracking** | `src/app/track/[token]/page.tsx`, `src/app/api/tracking/[token]/route.ts`, `src/components/CitizenTracking.tsx` | Hash lookup returns a sanitized, `no-store` status projection in plain language, with allocated and pending cargo. |
| **4-agent adversarial swarm** | `src/lib/swarm.ts` (`runSwarm`, `runSwarmBatch`), `src/lib/gemini.ts` (`generateStructured`), `src/lib/fallbacks/swarm.ts` | Triage → Hazard → Inventory → Dispatch. Every agent's JSON is Zod-validated. Server-side hard vetoes block flooded or closed routes. Any agent failure degrades to deterministic rules (`errorName` logging only). |
| **Live hazard inputs** | `src/lib/weather.ts`, `src/components/RoadReportEditor.tsx`, `src/lib/routing.ts` (`haversineKm`) | Open-Meteo telemetry with a 3s timeout. Operator road reports and an optional road photo (Gemini Vision) are authoritative clearance evidence. |
| **Atomic stock reservation** | `src/lib/incident-store.ts` (`createIncidentStore`, `incidentStore`), `src/lib/swarm.ts` (`allocateStock`) | SQLite WAL with `BEGIN IMMEDIATE` conditional updates, so concurrent coordinators can never double-spend a pack. |
| **Coordinator console and auth** | `src/components/Coordinator.tsx`, `src/components/IncidentDetail.tsx`, `src/lib/coordinator-auth.ts` (`verifyAccessKey`, `createSessionCookie`, `isCoordinator`) | Timing-safe key check and revocable HttpOnly SameSite=Strict sessions stored in SQLite. Lifecycle: assess → assign → depart → deliver. |
| **Offline driver SMS** | `src/lib/sms-codec.ts` (`encodeDispatchSms`, `decodeDispatchSms`, `inspectDispatchSms`), `src/components/DriverDecoder.tsx`, `public/sw.js` | A packet of at most 160 GSM-7 characters with a CRC-16/CCITT-FALSE checksum. A service worker caches `/driver` so decoding works with no internet. `?sms=` prefill and `sms:` handoff. |
| **API hardening** | `src/lib/http.ts` (`privateJson`, `errorJson`, `readJson`), `src/lib/rate-limit.ts` (`rateLimit`), `src/lib/errors.ts`, `next.config.ts` | Size-capped JSON bodies, content-type checks, per-endpoint rate limits, uncached private responses, CSP, HSTS, no framing or sniffing, and log-safe error names. |
| **Stage Demo mode** | `/?demo=1`, `src/lib/demo-hubs.ts`, `src/lib/deployment.ts` | An isolated synthetic exercise that runs with no API keys, so the demo never crashes. |

**Verification:** `npm run lint`, `npm run typecheck`, `npm test` (53 Vitest tests in `tests/`), `npm run test:a11y` (Playwright with axe at 375px and 1440px). `.github/workflows/verify.yml` runs all of them on every push.
