# Prompt Log

Exact prompts used in Google Antigravity and Codex to build Chaos-to-Convoy.

## Prompt 1 - Repo setup, rules, and skills (Antigravity)

alright we are setting up my repo for promptwars. dont write any app code yet, i just want the folder structure, rules, docs, and antigravity skills ready so we can build fast.

make an AGENTS.md in the root with my main rules: always check the graphify knowledge graph before reading raw files, dont touch code until docs/PRD.md and docs/ARCHITECTURE.md are updated, keep everything modular with proper types, and make sure every feature has a fallback or mock data so the demo doesnt break if wifi dies. also log our main prompts and decisions in docs/PROMPT_LOG.md.

create .agents/rules/ with three files:
01-code-quality.md for strict types, error boundaries, and no hardcoded keys (use .env.local and .env.example).
02-ui-wow-factor.md so the frontend doesnt look like generic templates. high contrast, smooth loading and streaming states, micro animations, mobile responsive.
03-demo-resilience.md for api timeouts, fallbacks, and a hidden demo mode toggle that fills realistic data when i pitch live.

make a docs/ folder with templates for PRD.md, ARCHITECTURE.md (with mermaid placeholders for system flow, gemini api, and data schema), PROMPT_LOG.md, TASKS.md, and PITCH.md.

set up 5 custom skills under .agents/skills/<skill-name>/SKILL.md with valid antigravity yaml frontmatter: prd-architect, gemini-integrator, ui-polish-auditor, deploy-smoke-test, and context-sync.

lastly make empty src/, public/, and scripts/ folders, plus .env.example and a .gitignore ignoring .env.local, node_modules, and build folders. check that all skill frontmatter is valid when youre done.

---

## Prompt 2 - Next.js scaffold and docs lock (Antigravity)

first add graphify-out/ to .gitignore so we stay well under the 10mb github limit.

next set up a clean next.js app router project with typescript and tailwind css here. install @google/genai, zod, lucide-react, leaflet, @types/leaflet, and add vitest and @vitest/ui as dev dependencies.

then fill out docs/PRD.md, docs/ARCHITECTURE.md, and docs/TASKS.md for Chaos-to-Convoy. its an offline-first emergency response and supply chain swarm for bengaluru floods.

make sure the docs cover:
1. messy multilingual and voice sos input (english, hinglish, kannada text plus an optional road hazard photo)
2. a 4-agent swarm that argues when supplies are low: TriageAgent, HazardAgent (using live open-meteo bengaluru weather), InventoryAgent (hard stock limits), and DispatchAgent (resolves vetoes and decides priority)
3. a 160 character max offline sms dispatch encoder and decoder for truck drivers when 4g/5g is down
4. zod validation on apis, semantic html and accessibility, real gemini api calls with no hardcoded fake responses, and vitest unit tests

dont build the swarm logic yet. just scaffold the project, make sure npm run build passes, and lock the docs.

---

## Prompt 3 - Backend swarm engine, SMS codec, and tests (Codex)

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

---

## Prompt 4 - 1-screen defense-tech War Room UI & Bengaluru Tactical Map (Antigravity)

codex just finished the backend swarm engine and tests in src/. now i need you to build the full 1-screen war room ui in src/app/page.tsx (and modular components under src/components/) wired up to our real /api/swarm endpoint.

for the design, go for a defense-tech mission control look like anduril lattice or palantir gotham. do not make it look like a generic rounded saas dashboard:
- obsidian black background (#09090B), razor-sharp rounded-sm or rounded-none panels, crisp 1px zinc-800 borders, zero blurry drop shadows.
- use monospace font for all telemetry, coordinates, agent timestamps, stock counts, and the sms packet.
- keep 90% of the screen monochrome (black, zinc, white). only use crimson (#EF4444) for VETO and flood hazards, amber (#F59E0B) for stock scarcity warnings, and emerald (#10B981) for verified convoy dispatch.

build a tight 3-column command layout that fits cleanly on desktop and stacks properly on mobile:
1. left panel (chaos intake + scarce inventory):
- sos text box with a live browser mic button (web speech api) so i can speak english, hinglish, or kannada emergencies live on stage.
- optional road hazard photo upload input.
- 3 quick one-click bengaluru flood preset buttons (like kengeri underpass medical emergency, mysore road bridge collapse, bellandur waterlogging) so judges or i can test in one click.
- live scarce inventory tracker showing remaining insulin packs, rescue boats, and food crates updating in real time.

2. center panel (live bengaluru tactical map):
- use leaflet with dark map tiles (cartodb dark_all) centered on bengaluru (12.9716, 77.5946). make sure leaflet is dynamically imported with ssr: false so next.js production build does not crash on window is not defined.
- plot warehouse pins, red hazard/veto polygons, and the verified convoy route line.
- top status bar showing live open-meteo bengaluru weather and rain status.

3. right panel (adversarial agent debate + offline sms dispatch):
- live streaming/step-by-step agent feed showing TriageAgent, HazardAgent, InventoryAgent, and DispatchAgent messages with clear VETO, COUNTER_BID, and APPROVED badges and the decision audit trail.
- at the bottom, a dedicated "OFFLINE 160-CHAR SMS PACKET" terminal box showing the exact compressed string, character counter (e.g. 142/160), a copy button, and a toggle to preview the decoded driver brief.

make sure all interactive buttons, inputs, and landmarks have proper semantic html (<main>, <section>, <button>) and aria-labels for accessibility. once built, run npm run build and npx vitest run to verify zero errors.
put this prompt in prompt llog too

---

## Prompt 5 - 95+ Hardening Plan & Rubric Gap Analysis (Antigravity)

You acted as a judge, and you have scored based on the criteria. I want you to make:
- Problem alignment and usefulness: 20 out of 20.
- AI integration and prompt engineering: I need that 20 out of 20.
- Advisory logic and reliability: I need it to be 20 out of 20.
- Code quality and security: should be 20 out of 20. It is the most basic and the bare minimum of this whole project.
- UI and UX, accessibility, and demo readiness: it should be above 18 or 19, no matter what.
Estimated total mock rubric should be more than 95. Make sure that you prepare the repository and the project for more than 95. Also, make sure you are just not creating stuff up, because to score high, you are actually doing, and it is actually helpful. The project should actually improve.
If you are working on problem alignment and usefulness to take it from 17 to 20, then you should actually work on that instead of just manipulating to just get a higher score. Make sure you're going to tell me what you want to do so that I can approve whatever can be done. This is for planning.
Do research, analyze the project, and analyze what needs to be done. Come up with the plan, let me know, and also log this into the prompt log. When I say approved, you can start working on it.

---

## Decision & Verification Summary

| Timestamp | Phase | Prompt Strategy | Outcome |
| :--- | :--- | :--- | :--- |
| 2026-12-10 12:05 | Setup | Spec-before-code lock + strict Next.js App Router scaffold (`@google/genai`, `zod`, `lucide-react`, `leaflet`, `vitest`) with zero fake AI policy and `graphify-out/` gitignored | Locked `PRD.md`, `ARCHITECTURE.md`, and `TASKS.md` for **Chaos-to-Convoy**; scaffolded typed App Router shell and verified clean `npm run build` |
| 2026-12-10 12:11 | Hour 2 | Run four structured Gemini reviews in sequence, enforce vetoes and warehouse caps in TypeScript, and preserve deterministic demo and degraded paths | Delivered `/api/swarm`, bounded Bengaluru weather fetch, CRC-16 SMS codec, and eight passing Vitest tests for API validation, stock, vetoes, and fallback |
| 2026-12-10 13:23 | Hour 2 | Build 3-column obsidian defense-tech War Room (`#09090B`, 1px `zinc-800` borders, monospace telemetry) with SSR-safe Leaflet `dark_all` map, Web Speech mic, presets, live Open-Meteo bar, and offline 160-char SMS decoder | Built modular UI (`ChaosIntakePanel`, `TacticalMapPanel`, `BengaluruMapCanvas`, `AgentDispatchPanel`, `WarRoomClient`, `/api/weather`); `tsc --noEmit`, `next build`, and all 8 Vitest tests passed |
| 2026-12-10 13:58 | Hour 2 | Upgrade War Room to full-bleed Palantir/Lattice HUD (`fixed inset-0` dark-filtered OpenStreetMap tiles, zero API key), OSRM GeoJSON driving routes (`src/lib/routing.ts`), live Open-Meteo temp/rain/wind/humidity bar, and live Hub Readiness state | Delivered `routing.ts`, `TopTelemetryBar.tsx`, floating translucent `bg-zinc-950/85 backdrop-blur-md` HUD panels, and Victoria EOC/Bengaluru coordinates; `tsc --noEmit`, `next build`, and all 8 Vitest tests passed |
| 2026-12-10 14:15 | Hour 3 | Deep codebase, security, UX, and test audit (`eslint-config-next`, `@vitest/coverage-v8`, server stock ledger, Leaflet XSS fix, `README.md`), followed by 95+ engineering upgrade plan | `14/14` Vitest tests (`92.49%` line coverage), `0` lint/type/audit issues, live smoke test verified; drafted 95+ upgrade plan awaiting user approval |
| 2026-12-10 14:43 | Hour 3 | Unified Chennai 3-role workflow (Citizen `/` + `/track/[token]`, Coordinator `/coordinator`, Driver `/driver`, SQLite WAL `node:sqlite`) with 95+ hardening (CSP/security headers, rate limiting, XSS-safe DOM popups, Gemini Vision `photoFindings`, batch priority arbitration, 7-field SMS anatomy) | `0` ESLint errors/warnings, `0` TS errors, `21/21` Vitest tests passing (`tests/incidents.test.ts` + `tests/swarm.test.ts`), clean `next build`, and full live E2E production smoke test including Open-Meteo Chennai (`29.1°C`) and 74-char SMS |
| 2026-12-10 14:54 | Hour 3 | Expand Google tooling stack: Gemini multimodal audio SOS intake (`/api/audio-triage`), Coordinator Gemini Vision road photo upload (`IncidentDetail`), Google Maps navigation handoff (`google-maps.ts`), and Google Cloud Run standalone `Dockerfile` + `scripts/deploy-cloudrun.sh` | `0` ESLint errors/warnings, `0` TS errors, `22/22` Vitest tests passing, clean `next build` (`output: "standalone"`), ready for Cloud Run & GitHub push |
| 2026-12-10 15:02 | Hour 3 | Benchmark hardening (`HERALD` gap closure): decompose `CitizenIntake`/`IncidentDetail` (`VoiceIntakeControls`, `RoadReportEditor`), eliminate all `eslint-disable`, drop production `'unsafe-eval'` CSP + add HSTS, optimize SQLite `queueSummaries()` + visibility-aware `CitizenTracking` + `ReliefMap` ref deps, fix `h1->h2->h3` hierarchy + 1-click `/coordinator` stage demo launch, and add `tests/api-coverage.test.ts` | `0` ESLint errors/warnings, `0` TS errors, `26/26` Vitest tests passing (`92.13%` stmt / `93.15%` line / `96.59%` fn coverage), clean `next build` |
| 2026-12-10 15:18 | Hour 3 | Live Free Tier Gemini verification & model-default fix: update default `GEMINI_MODEL` from deprecated `gemini-2.5-flash` (404 for new projects) to `gemini-3.5-flash-lite` and refine `HazardAgent` prompt so CLEAR alternates are not over-vetoed | Verified live standalone `POST /api/swarm` end-to-end (`MODE: LIVE`, live Open-Meteo `28.7°C`, all 4 agents `GEMINI`, `underpass` vetoed, `alternate` `DISPATCH`, `87`-char SMS) |
| 2026-12-10 15:39 | Hour 3 | Spatial daylight UI redesign inspired by crisp frosted-glass weather/telemetry interfaces: ice-slate gradient canvas, pill role switcher (`bg-slate-900` active), frosted `backdrop-blur-md` glass cards, daylight OpenStreetMap streets + concentric flood hazard contour rings (`ReliefMap`), dark contrast SMS packet & hub ledger anchors | `0` ESLint errors/warnings, `0` TS errors, `28/28` Vitest tests passing, clean `next build`, Graphify rebuilt (`502` nodes, `1083` edges) |
| 2026-12-10 16:00 | Hour 3 | Strip all gradients, blur glass, eyebrow kickers, and decorative heading punctuation ("unslop") across Citizen, Coordinator, Map, Tracking, Driver, and Error views on top of the `@tailwindcss/turbopack` daylight layout | Zero `gradient`/`backdrop-blur`/`shadow-[...]` left in `src/`, `0` ESLint/TS errors, `28/28` Vitest tests passing (`89.11%` stmt / `90.46%` line coverage), clean `next build` |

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
