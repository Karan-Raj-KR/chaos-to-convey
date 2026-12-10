# Execution Checklist — Chaos-to-Convoy (3-Hour Sprint)

## Setup (Completed Pre-Sprint)

- [x] Ignore `graphify-out/` in `.gitignore` to stay under the 10MB GitHub limit
- [x] Lock `docs/PRD.md`, `docs/ARCHITECTURE.md`, and `docs/TASKS.md`
- [x] Scaffold Next.js (App Router) + TypeScript + Tailwind CSS
- [x] Install `@google/genai`, `zod`, `lucide-react`, `leaflet`, `@types/leaflet`, `vitest`, `@vitest/ui`
- [x] Verify `npm run build` passes on clean scaffold

## Hour 1 — Core Loop (Schemas, SMS Codec & Swarm Skeleton)

- [x] Define strict Zod schemas in `src/lib/schemas.ts` (intake, triage, hazard, inventory, dispatch, SMS packet)
- [x] Seed the Bengaluru relief warehouse and hard scarcity limits in `src/lib/swarm.ts`
- [x] Implement & unit-test `<= 160` char Offline SMS Encoder & Decoder (`src/lib/sms-codec.ts`) with Vitest
- [x] Build `InventoryAgent` and `DispatchAgent` deterministic scarcity/veto logic + Vitest unit tests
- [x] Build accessible semantic HTML shell + Bengaluru Leaflet map component

## Hour 2 — AI + Live Weather + UI Polish

- [x] Integrate four sequential server-side `@google/genai` structured calls and optional HazardAgent photo review with strict timeouts
- [x] Integrate live Open-Meteo Bengaluru weather API with Zod validation & timeout handling
- [x] Implement `POST /api/swarm` with explicit validation, degraded, and Stage Demo responses
- [x] Connect the UI to `POST /api/swarm` and surface phase progress
- [x] Add multilingual/voice SOS presets (English, Hinglish, Kannada) & Driver Offline SMS Decoder view
- [ ] Run `ui-polish-auditor` pass (contrast, a11y landmarks, keyboard navigation, mobile 375px + 1280px projector)

## Hour 3 — Test, Deploy & Pitch

- [x] Run full `vitest` suite (+ coverage), `tsc --noEmit`, `npm run lint`, and `npm run build`
- [ ] Execute final `deploy-smoke-test` with live `GEMINI_API_KEY` (production build & Open-Meteo smoke tests already passed in degraded/demo modes)
- [ ] Deploy to Vercel / Google Cloud Run and verify live URL
- [x] Populate `docs/PITCH.md` for Chaos-to-Convoy (complete 2 timed 90-second dry runs before stage)
- [x] Sync `README.md`, `docs/ARCHITECTURE.md`, and `docs/PROMPT_LOG.md` with verified implementation

## Chennai citizen-to-responder milestone

- [x] Update the PRD and architecture for citizen intake, scoped coordinator review, and the driver handoff
- [x] Save Tamil, English, and Tanglish SOS reports before assessment and issue a private tracking link
- [x] Add Chennai weather, a Guindy warehouse, a Velachery exercise, road review, and a map-centered coordinator console
- [x] Reserve shared stock atomically, protect live coordinator access, and isolate each Stage Demo exercise
- [x] Track assignment, departure, delivery, and pending cargo and provide the offline driver SMS decoder
- [x] Verify the production-rendered demo flow and 21 unit and integration tests, TypeScript, ESLint, and the Next.js production build
- [x] Harden security headers (`next.config.ts`), rate limiting (`src/lib/rate-limit.ts`), XSS-safe Leaflet popups, and batch priority arbitration (`runSwarmBatch`)
- [x] Benchmark hardening: extract `VoiceIntakeControls` & `RoadReportEditor`, remove all `eslint-disable`, tighten production CSP/HSTS, add SQLite `queueSummaries()`, fix `h1->h2->h3` hierarchy + 1-click `/coordinator` demo launch, and reach `26/26` passing tests (`92.13%` stmt / `93.15%` line V8 coverage)
- [ ] Verify browser interaction visually in Chrome (blocked locally by macOS `DevToolsActivePort` `EPERM`) and deploy live URL with billed `GEMINI_API_KEY`

## Dispatch reliability and reviewer evidence

- [x] Use the coordinator's SQLite ledger for every live warehouse read. Keep standalone assessments read-only and multi-hub arbitration synthetic.
- [x] Invalidate the previous proposal at reassessment. Block held and stale assignments, release the driver packet in the reservation transaction, and remove directions that can diverge from the confirmed road.
- [x] Provide persistent single-host Docker storage and restrict the disposable Cloud Run launcher to synthetic exercises.
- [x] Run the two-process restart smoke, 28 Vitest checks, TypeScript, ESLint, and the webpack production build.
- [x] Replace the Bengaluru pitch with the Chennai three-role walkthrough and an independent reviewer script.
- [x] Redesign frontend UI to a daylight frosted-glass spatial layout (`WeatherSwim`-inspired pill nav, daylight OSM map + flood hazard contour rings, crisp slate/emerald/amber/rose contrast across Citizen, Coordinator, Tracking, and Driver views).
- [ ] Record an unbriefed participant's two-device walkthrough and offline phone handoff. Browser access was unavailable in this session.

- [x] Publish automated hold reasons to citizen tracking. Verify a blocked-road hold, alternate, and restart in the compiled app, with 29 passing tests.

- [x] Consolidate coordinator road evidence validation, reject missing warehouse scopes, and remove unused external routing. Verify 32 tests and the compiled hub-to-direct restart scenario.

## Submission quality review · 2026-12-10

- [x] Remove unused routes and the full-incident queue reader. Share Gemini response validation and enforce unused-variable checks in TypeScript.
- [x] Require reassessment after edits, hold unresolved hazard evidence, and prevent fallback substitution for unsupported medical requests.
- [x] Revoke sessions on sign-out, ignore untrusted proxy headers, limit JSON streams, and discard unfinished microphone recordings.
- [x] Verify 50 Vitest tests, type checking, lint, the production webpack build, a two-process reservation race and the restart handoff.
- [x] Add the mobile and desktop Playwright and axe journey to CI.
- [x] Deploy live app to Vercel (`https://chaos-to-convey-karan.vercel.app`), fix `/driver` `SAMPLE_PACKET` CRC-16 checksum for CI Playwright/axe, register `/driver` Service Worker (`/sw.js`), wire `?sms=` / `sms:` driver handoff, fix emerald hover state, and add SVG icon + OpenGraph metadata.
- [ ] Obtain a passing Chromium CI result, a manual screen-reader walkthrough and a current npm advisory result. The local browser launch and registry access were blocked.
