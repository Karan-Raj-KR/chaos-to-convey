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

## Decision & Verification Summary

| Timestamp | Phase | Prompt Strategy | Outcome |
| :--- | :--- | :--- | :--- |
| 2026-12-10 12:05 | Setup | Spec-before-code lock + strict Next.js App Router scaffold (`@google/genai`, `zod`, `lucide-react`, `leaflet`, `vitest`) with zero fake AI policy and `graphify-out/` gitignored | Locked `PRD.md`, `ARCHITECTURE.md`, and `TASKS.md` for **Chaos-to-Convoy**; scaffolded typed App Router shell and verified clean `npm run build` |
| 2026-12-10 12:11 | Hour 2 | Run four structured Gemini reviews in sequence, enforce vetoes and warehouse caps in TypeScript, and preserve deterministic demo and degraded paths | Delivered `/api/swarm`, bounded Bengaluru weather fetch, CRC-16 SMS codec, and eight passing Vitest tests for API validation, stock, vetoes, and fallback |
| 2026-12-10 13:23 | Hour 2 | Build 3-column obsidian defense-tech War Room (`#09090B`, 1px `zinc-800` borders, monospace telemetry) with SSR-safe Leaflet `dark_all` map, Web Speech mic, presets, live Open-Meteo bar, and offline 160-char SMS decoder | Built modular UI (`ChaosIntakePanel`, `TacticalMapPanel`, `BengaluruMapCanvas`, `AgentDispatchPanel`, `WarRoomClient`, `/api/weather`); `tsc --noEmit`, `next build`, and all 8 Vitest tests passed |
| 2026-12-10 13:58 | Hour 2 | Upgrade War Room to full-bleed Palantir/Lattice HUD (`fixed inset-0` dark-filtered OpenStreetMap tiles, zero API key), OSRM GeoJSON driving routes (`src/lib/routing.ts`), live Open-Meteo temp/rain/wind/humidity bar, and live Hub Readiness state | Delivered `routing.ts`, `TopTelemetryBar.tsx`, floating translucent `bg-zinc-950/85 backdrop-blur-md` HUD panels, and Victoria EOC/Bengaluru coordinates; `tsc --noEmit`, `next build`, and all 8 Vitest tests passed |
