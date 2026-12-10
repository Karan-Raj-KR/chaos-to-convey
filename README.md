# Chaos-to-Convoy

Offline-first, adversarial multi-agent emergency response and supply chain swarm for Bengaluru floods.

> **Live Demo:** Placeholder — not yet deployed to a public URL (verify locally via `npm run build && npm run start`, or deploy to Vercel / Google Cloud Run).

**Quick Links:** [Product Requirements (`docs/PRD.md`)](docs/PRD.md) · [System Architecture (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md) · [Prompt & Engineering Log (`docs/PROMPT_LOG.md`)](docs/PROMPT_LOG.md)

---

## The Problem

During severe Bengaluru monsoon flooding (e.g., Kengeri underpass, Mysore Road, Bellandur Ecospace, Silk Board), emergency operations centers face three compounding failures:

1. **Unstructured Multilingual Chaos:** SOS messages arrive in messy English, Hinglish, and Kannada (often via voice or accompanied by road photos), making manual triage slow.
2. **Unsafe Routing & Scarcity Blind Spots:** Standard chat assistants or spreadsheets neither enforce hard warehouse stock limits nor block flooded road corridors before trucks leave the depot.
3. **Last-Mile Dead Zones:** Field convoy drivers operate where 4G/5G connectivity drops, requiring compact, error-checked dispatch instructions rather than heavy web dashboards.

## Why Chaos-to-Convoy Is Different from a Chatbot

A single LLM prompt will happily hallucinate warehouse inventory, ignore flooded corridors, or emit unvalidated prose. Chaos-to-Convoy enforces **adversarial separation of concerns** backed by **deterministic TypeScript & Zod invariants**:

- **Server-Side Hard Guards:** `HazardAgent` and `DispatchAgent` cannot override operator-flagged `FLOODED`/`CLOSED`/`UNKNOWN` corridors, unreviewed road photos, or severe WMO weather codes.
- **Strict Scarcity Ledger:** `InventoryAgent` computes allocations against the `BLR-RELIEF` (Victoria Hospital EOC) ledger (`1` insulin pack, `2` rescue boats, `3` food crates). Repeated dispatches deplete stock down to zero, triggering `COUNTER_BID` shortfalls and eventually an `InventoryAgent` `VETO` / `DispatchAgent` `HOLD`.
- **Zero Hardcoded Fake AI Responses:** When `GEMINI_API_KEY` is missing, rejected, or times out, the system never passes off canned fixtures as Gemini output—it falls back to explicitly labeled deterministic `RULES` (`mode: "DEGRADED"`), while Stage Demo Mode (`/?demo=1` or `Cmd/Ctrl+Shift+D`) explicitly marks responses as `DEMO`.

## Core Capabilities

- **Multilingual & Voice SOS Intake:** Accepts English, Hinglish, and Kannada text (`sosText`), live browser dictation via the Web Speech API (`en-IN`, `hi-IN`, `kn-IN`), and optional JPEG/PNG/WebP road hazard photos (up to 2 MiB, magic-byte validated).
- **4-Agent Adversarial Negotiation:** Sequential `TriageAgent` -> `HazardAgent` -> `InventoryAgent` -> `DispatchAgent` execution using `@google/genai` structured JSON (`responseJsonSchema`) with `10s` text / `18s` multimodal `AbortSignal` timeouts.
- **Live Open-Meteo & OSRM Integration:**
  - `GET /api/weather` pulls live Bengaluru (`12.9716, 77.5946`) temperature, humidity, rain, precipitation, wind speed, and WMO weather code from Open-Meteo (`3s` timeout).
  - Client tactical map renders OpenStreetMap dark-filtered tiles with real road-following GeoJSON polylines via OSRM (`src/lib/routing.ts`, `3s` timeout + fallback) for vetoed corridors and operator-cleared detours.
- **Offline 160-Character GSM-7 SMS Codec:** `src/lib/sms-codec.ts` deterministically compresses verified dispatches (`C1:<convoyId>:<priority>:<warningMask>:<cargo>:<route>:<crc16>`) into `<= 160` single-septet GSM-7 ASCII characters with a CRC-16/CCITT-FALSE checksum and offline driver brief decoder that works with zero internet.

## Architecture

```mermaid
flowchart TD
    UI["War Room HUD (ChaosIntake, TacticalMap, AgentDispatch)"]
    UI -->|"GET /api/weather"| Weather["Open-Meteo Bengaluru (3s timeout)"]
    UI -->|"OSRM Driving API (3s timeout)"| OSRM["OSRM GeoJSON Road Polylines"]
    UI -->|"POST /api/swarm (Zod validated)"| SwarmAPI["/api/swarm + BLR-RELIEF Ledger"]

    SwarmAPI --> Triage["1. TriageAgent (Gemini JSON / Rule Fallback)"]
    Weather --> Hazard["2. HazardAgent (Weather + Photo + Corridor Vetoes)"]
    Triage --> Hazard
    Hazard --> StockMath["Deterministic Stock Allocation (allocateStock)"]
    StockMath --> Inventory["3. InventoryAgent (COUNTER_BID / VETO on Scarcity)"]
    Inventory --> Dispatch["4. DispatchAgent (Server Veto Guards -> DISPATCH / HOLD)"]

    Dispatch -->|"status = DISPATCH"| Ledger["Commit Remaining Stock to BLR-RELIEF"]
    Dispatch -->|"status = DISPATCH"| SMS["160-Char GSM-7 SMS Codec (CRC-16)"]
    SMS --> UI
```

## Tech Stack

- **Framework & Language:** Next.js `16.5.1` (App Router), React `19.3.1`, TypeScript (`strict: true`)
- **Styling & Icons:** Tailwind CSS `v4`, `lucide-react`
- **AI & Validation:** `@google/genai`, `zod`
- **Mapping & Telemetry:** `leaflet`, OpenStreetMap tiles, OSRM Driving API, Open-Meteo Forecast API
- **Testing & Quality:** `vitest`, `@vitest/coverage-v8`, `@vitest/ui`, `eslint` (`eslint-config-next`)

## Setup & Commands

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env.local` and set your server-only Gemini API key:

```bash
cp .env.example .env.local
```

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
API_TIMEOUT_MS=10000
NEXT_PUBLIC_ENABLE_DEMO_SHORTCUT=true
```

> Never expose `GEMINI_API_KEY` via `NEXT_PUBLIC_*` or client components.

### 3. Run Locally

```bash
npm run dev
```

Open `http://localhost:3000` (append `?demo=1` or press `Cmd/Ctrl+Shift+D` for Stage Demo Mode).

### 4. Quality Gate & Tests

```bash
npm run lint
npm run typecheck
npm run test:coverage
npm run build
```

## Verified Test Results

Executed against the current codebase (`tests/swarm.test.ts` with mocked `@google/genai/node`, mocked `fetch` for deterministic unit tests, plus live production `next start` HTTP verification):

- **`npm run lint`:** Passed (`0` errors, `0` warnings).
- **`npm run typecheck`:** Passed (`tsc --noEmit`, `0` errors).
- **`npm run test:coverage`:** `1` test file, **`14/14` tests passed** covering Zod intake/photo rejection, `?demo=1` isolation, worst-case 160-char GSM-7 SMS round-trip and CRC-16 tamper rejection, bounded non-negative stock math, sequential 4-agent veto overrides, severe WMO weather holds, timeout/malformed-JSON degradation, repeated dispatch depletion to `HOLD` + `/api/warehouse` restock, unreviewed photo vetoes, multilingual English/Hinglish/Kannada triage, OSRM GeoJSON conversion/fallback, and `/api/weather` degradation.
  - **V8 Coverage (`src/lib/**` + `src/app/api/**`):** `91.95%` statements, `79.18%` branches, `96.29%` functions, `92.49%` lines (`sms-codec.ts`: `100%` lines, `swarm.ts`: `98.93%` lines, `warehouse-store.ts`: `100%`).
- **`npm run build`:** Passed cleanly (`/`, `/api/swarm`, `/api/warehouse`, `/api/weather`).
- **Live HTTP Smoke Check (`next start`):** Verified `GET /api/weather` (live Open-Meteo `28.8°C`, `30% RH`), OSRM driving polyline (`649` GeoJSON points, `19.3 km`), and 3 consecutive `POST /api/swarm` runs depleting `BLR-RELIEF` from `1/2/3` -> `0/1/1` -> `0/0/0` -> `HOLD (VETO)`.

## Security & Accessibility Measures

- **Server-Only Secrets:** `GEMINI_API_KEY` is read exclusively in `src/lib/swarm.ts` on the Node runtime; `.env.local` is gitignored.
- **Strict Input & Output Validation:** Request bodies are capped at `3 MiB`, UTF-8 decoded, and validated by `sosIntakeSchema` (including image magic-byte inspection for JPEG/PNG/WebP). Model outputs are validated against `responseJsonSchema` + Zod.
- **Prompt Injection & XSS Defenses:** System prompts treat all SOS/route text as untrusted evidence; Leaflet popups construct DOM nodes via `textContent` rather than HTML interpolation.
- **Accessibility:** Semantic `<header>`, `<main>`, `<section>`, `<article>` landmarks, explicit `aria-label` / `aria-pressed` / `aria-live="polite"` attributes, `progressbar` roles on scarce stock bars, keyboard `focus-visible` outlines, and `prefers-reduced-motion` support.

## Current Limitations

- **Live Gemini Billing Requirement:** During live verification with the local `.env.local` key, Google returned `403 PERMISSION_DENIED` (free tier unavailable on that GCP project), so `/api/swarm` ran in `DEGRADED` (`RULES`) mode. Setting a billed/active `GEMINI_API_KEY` enables `LIVE` (`GEMINI`) mode without code changes.
- **In-Memory Hub Ledger:** `BLR-RELIEF` warehouse stock persists in memory for a single Node process and resets on server restart/cold start (no external database in 3-hour MVP scope).
- **Routing Scope:** OSRM computes driving paths along OpenStreetMap roads between pre-mapped corridor waypoints; it does not ingest a live municipal flood-sensor feed and relies on operator corridor reports + weather/photo checks.
- **Offline Boundaries:** The 160-character SMS encoder/decoder, rule-based triage fallback, and stock ledger operate completely offline; map tiles (`tile.openstreetmap.org`), OSRM routing, Open-Meteo weather, live Gemini calls, and browser Web Speech API require connectivity.

## Judge Walkthrough (60 Seconds)

1. Check the top bar for live Open-Meteo Bengaluru telemetry (`TEMP`, `RAIN`, `WIND`, `HUMIDITY`) and the right panel for live Bengaluru Relief Hub readiness and distances.
2. Click **P-01 Kengeri Underpass Medical** (or use **VOICE SOS** / paste Kannada or Hinglish text).
3. Click **EXECUTE SWARM DISPATCH** and watch `TriageAgent` -> `HazardAgent` (vetoes flooded underpass) -> `InventoryAgent` (`COUNTER_BID` on insulin shortage) -> `DispatchAgent` (selects cleared bypass on the map).
4. Click **DECODE** in the bottom SMS terminal to inspect the driver brief, then click **EXECUTE SWARM DISPATCH** twice more to observe `BLR-RELIEF` stock deplete to `0/0/0` and trigger a hard `VETO` / `HOLD`. Click **RESTOCK** to reset hub inventory.
