# Prompt and engineering log

Selected implementation prompts from Google Antigravity and Codex, with a chronological summary of decisions and verification. Historical entries describe the project at that stage. See the [current architecture](ARCHITECTURE.md) for the active Chennai implementation.

## Earlier milestones

| Local time | Goal | Outcome at that stage |
| --- | --- | --- |
| 12:05 | Establish the PRD, architecture, strict TypeScript, and demo fallback rules. | Scaffolded Next.js and documented the first Bengaluru exercise. |
| 12:11 | Use Gemini for structured triage and deterministic rules for stock and road vetoes. | Built the swarm endpoint, bounded the weather lookup, and added a checksummed SMS codec with eight tests. |
| 13:23–13:58 | Give a coordinator one place to review reports, road conditions, stock, and the driver brief. | Added voice intake, a map and weather panel, and the offline decoder. |
| 14:15 | Audit API boundaries, stock handling, and map rendering. | Added coverage checks and addressed unsafe map popup rendering. |
| 14:43–15:02 | Move to Chennai and separate citizen, coordinator, and driver roles. | Added authenticated coordination, private tracking, simulated exercises, audio and photo intake, and tests for session and inventory behavior. |
| 15:18 | Verify the live model on a constrained dispatch scenario. | A live Gemini run and Chennai Open-Meteo lookup were recorded. The alternate remained available after the underpass veto. The later confirmation change moved driver packet release behind the reservation. |
| 15:39–16:00 | Refine the citizen and dispatch screens for a clearer demo. | Simplified controls, map overlays, navigation, and typography. |

## Core engine prompt (Codex)

read AGENTS.md, docs/PRD.md, and docs/ARCHITECTURE.md first. now build the core backend for chaos-to-convoy inside src/:

1. src/lib/types.ts and src/lib/schemas.ts
add typescript types and zod schemas for sos input, warehouse inventory (keep stock tight like 1 insulin pack, 2 rescue boats, 3 food crates), weather hazards, agent messages (with VETO and COUNTER_BID states), and dispatch decisions.

2. src/lib/sms-codec.ts
write an encoder and decoder that packs a verified dispatch decision (convoy id, route, cargo, hazard warning, priority) into a 160 character max sms string, and decodes it back into a readable driver brief.

3. src/lib/weather.ts
pull live bengaluru weather and rain data from open-meteo (lat 12.9716, lon 77.5946) with a 3 second timeout and a fallback if it fails.

4. src/lib/swarm.ts and src/app/api/swarm/route.ts
validate incoming requests with zod. run 4 real gemini api calls with @google/genai returning json in sequence:
- TriageAgent: parses messy english, hinglish, or kannada sos text into urgency, location, and needed supplies
- HazardAgent: checks live weather and road conditions and vetoes unsafe routes so it forces a reroute
- InventoryAgent: checks stock limits and flags shortages
- DispatchAgent: resolves the vetoes and shortages, logs why it picked that route and convoy, and calls sms-codec.ts to make the 160 char sms packet

5. tests/swarm.test.ts
write 6 to 8 vitest unit tests for zod validation (rejecting bad inputs), sms packet length (must be <= 160 chars) plus decoding back, stock math so inventory never goes negative, and hazard veto overrides.

keep types strict, read GEMINI_API_KEY from process.env with no hardcoded keys, and make sure npx vitest run passes 100%.

## Chennai citizen-to-responder execution prompt

> Build the next milestone of Chaos-to-Convoy in this repo. Turn the existing swarm engine into a citizen-to-responder flood relief app, with Chennai as the first demo city.
>
> Read AGENTS.md, docs/PRD.md, and docs/ARCHITECTURE.md. Follow Graphify-first and update the PRD and architecture before editing src/. Record this execution prompt and the verified outcome in docs/PROMPT_LOG.md. Keep credentials out of the log.
>
> Build one complete journey across three roles.
>
> 1. Citizen
>    - Make Request Help the primary action on a mobile-first public page. Let people describe what happened in Tamil, English, or Tanglish. Let them enter a landmark or share a location pin without requiring location permission.
>    - Save the request before running AI. Give the citizen a reference number and a private status link they can reopen on another device without an account.
>    - Show plain-language updates that explain what happens next. Cover received, under review, help assigned, awaiting clearance or supplies, on the way, and delivered. Show what remains pending if supplies are only partially allocated. Show “on the way” only after a responder confirms departure. Keep other citizens’ reports and internal agent messages private.
>
> 2. Coordinator
>    - Build a working incident queue and a map-centered incident detail view. Show the original SOS, parsed location and urgency, requested supplies, warehouse stock, road reports, and the four-agent decision audit trail.
>    - Adapt the active scenario from Bengaluru to Chennai, including the Open-Meteo location, demo landmarks, relief hub, and candidate routes. Label simulated road conditions as demo data.
>    - Reuse the existing Gemini pipeline and server-side veto and stock checks. Let the coordinator review or correct triage, assess an alternate route, and confirm a dispatch or hold. Assignments must reserve shared stock exactly once, including when requests are retried or reviewed concurrently. Protect coordinator actions and views from public access.
>
> 3. Driver
>    - Let the coordinator copy the existing checksummed SMS of at most 160 characters. Provide a simple decoder the driver can use without internet after the page has loaded.
>    - Show the route, cargo, and hazard warning as a readable brief. Let the coordinator record departure and delivery so the citizen’s status reflects real actions.
>
> Make the product feel complete enough to demo on a phone and a projector. Prioritize a clear citizen intake, an actionable coordinator view, and a memorable handoff to the driver. Use the smallest persistence approach that shares state across sessions and devices in the demo environment. Use .env.local for Gemini credentials and avoid printing them.
>
> Provide a clearly labeled, repeatable Stage Demo scenario that works without external services. A citizen in Chennai submits a messy Tamil SOS. The direct road is vetoed, the hub is short on supplies, and the coordinator reviews a safe alternate and a partial allocation. The driver decodes the SMS offline. The citizen sees what is coming and what is still pending. Make the same flow work with real submissions outside Stage Demo Mode.
>
> Verify the entire journey through the normal UI in separate citizen and coordinator sessions. Test status transitions, concurrent stock reservation, veto enforcement, and offline SMS decoding. Run Vitest, TypeScript checks, and a production build. Refresh Graphify and update docs/TASKS.md. Report the exact demo entry point and which parts were verified with live services.

**Verified outcome (2026-12-10 14:33 local).** Implemented persistent citizen intake and private tracking, authenticated coordinator review, SQLite stock reservation, and the offline driver decoder. The production-render and route-handler smoke test covered the Chennai exercise through delivery, including the 74-character SMS and the remaining insulin shortage. Vitest (19 tests), TypeScript, lint, and the webpack production build passed. Interactive browser verification was blocked by browser-host and sandbox startup failures. Gemini and Open-Meteo probes could not resolve their hosts.

## Dispatch reliability follow-through (2026-12-10 15:24 local)

The user asked to implement the full reliability plan in one pass. The plan unified live stock, gated driver handoff on confirmation, verified durable tracking, and replaced the outdated pitch with independently reproducible evidence.

Live previews now read the coordinator SQLite ledger and do not release a driver packet. The confirmed SMS is stored in the same transaction that deducts stock. Reassessment invalidates the previous proposal. The live map shows reported locations without drawing guessed approved routes. The durable single-host setup and disposable Cloud Run exercise have separate deployment instructions. All 28 tests, type checking, lint, and the webpack production build passed. A fresh process reopened the same demo tracking link, 74-character confirmed packet, and stock, then recorded departure and delivery with one insulin pack still pending. Docker and Cloud Run were not exercised. An independent browser and phone walkthrough is still pending.

## Reviewer readiness (2026-12-10 16:05 local)

The user asked to improve the submission and curate the prompt log. This edition retains the implementation prompts, the project pivot, verified milestones, and open limitations.

A blocked assessment now updates citizen tracking with a specific hold reason. The production smoke opens with every route blocked, checks that no packet is issued, clears an alternate, confirms the 74-character SMS, and resumes delivery in a new process. The production webpack build, TypeScript, lint, and all 29 Vitest tests passed. An independent phone walkthrough remains pending.

## Code quality follow-up

The evaluation identified code quality as the weakest category. The coordinator now validates road and photo evidence with the same schema as standalone assessment, before changing incident state. Missing warehouse scopes fail closed. Removed the unused external routing integration and its test fixtures, and aligned the voice upload limit with its schema.

Verified 32 tests, lint, TypeScript, and the production webpack build. The restart smoke created and confirmed the exercise through the compiled API hub, then reopened it through the direct handlers in a fresh process. The submission evaluator was not rerun.

## 2026-12-10 17:14 IST · Submission quality review

The user asked for an evaluator-style review of code quality, accessibility, testing and security. We traced each role and tested observable failures. Confirming a corrected triage now requires another assessment. Missing photo findings and unresolved road vetoes require review. The medical fallback keeps unsupported requests urgent without assigning unrelated insulin. Gemini audio and text share the same structured response validation.

Staff sessions now expire and revoke in SQLite. Public handlers use the same throttles in production and tests. Keyboard users can focus the saved receipt, and the tracker reports a failed refresh while retaining its last status. Leaving the intake form discards an unfinished audio note. Stage Demo uses fixed sample evidence.

## 2026-12-10 17:30 IST · CI green fix & Hack2Skill screening upgrades

Fixed the failing GitHub Actions Playwright/axe check (`scripts/check-accessibility.mjs` line 92) caused by a stale `B04A` checksum in `DriverDecoder.tsx` `SAMPLE_PACKET` by computing it directly via `encodeDispatchSms(...)`. Added `/sw.js` offline reload caching for `/driver`, `?sms=` + `sms:` mobile handoff buttons and fixed `hover:bg-emerald-800` in `IncidentDetail.tsx`, added `src/app/icon.svg` and OpenGraph/Twitter metadata in `src/app/layout.tsx`, and added the live Vercel URL (`https://chaos-to-convey-karan.vercel.app`) to `README.md`.

All 50 Vitest tests passed, including a shuffled run. Backend V8 coverage measured 94.21% of lines and 77.88% of branches. Strict TypeScript, ESLint and the webpack production build passed. Two compiled coordinator processes competed for the last pack, with one successful reservation and one conflict. A separate restart test restored the tracking link, 74-character packet and stock through delivery. Configured credentials were absent from the submission files and browser assets. A local gcloud stub checked the deployment command with synthetic values.

The Chromium and axe journey is wired into the repository verification workflow. This machine denied Chromium launch and the npm advisory registry was unreachable. A browser pass, assistive technology walkthrough, current advisory result and new competition score remain unverified. This run used synthetic data and mocked or unavailable external services.

## 2026-12-10 17:44 IST — Final code-quality pass (score 95.97 → resubmission)

Prompt strategy: target the lowest evaluator axis (Code Quality 86) with zero-risk, behaviour-preserving refactors only. Centralized the repeated `error instanceof Error ? error.name : "UnknownError"` log-safe pattern from seven API routes and lib modules into `src/lib/errors.ts#errorName` with a new unit test (`tests/errors.test.ts`), and replaced duplicated Tailwind class strings in `IncidentDetail.tsx` with named constants. ESLint, strict `tsc --noEmit` and all 52 Vitest tests passed after each step.
