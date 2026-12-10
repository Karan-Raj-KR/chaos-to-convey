# Chaos-to-Convoy

Offline-first, adversarial multi-agent flood relief coordination system across **Citizen**, **Coordinator**, and **Driver** roles (Chennai as the primary exercise city).

> **Quick Start (Stage Demo & Local Live):** Run `npm run build && npm run start` and open `/?demo=1` for the deterministic Stage Demo exercise, or add a `GEMINI_API_KEY` and `COORDINATOR_ACCESS_KEY` to `.env.local` for full live mode.

**Quick Links:** [Product Requirements (`docs/PRD.md`)](docs/PRD.md) · [System Architecture (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md) · [Prompt & Engineering Log (`docs/PROMPT_LOG.md`)](docs/PROMPT_LOG.md)

---

## Chosen Vertical

**Disaster Response & Emergency Supply-Chain Logistics** (offline-first urban flood relief coordination across **Citizen**, **Coordinator**, and **Driver** roles, with **Chennai** as the primary active city).

## The Problem

During urban monsoon floods (e.g., Velachery, Adyar, Saidapet, T Nagar in Chennai), emergency response breaks down at three handoffs:

1. **Unstructured Multilingual SOS Chaos:** Citizens report emergencies in Tamil, Tanglish, or English—often without GPS permissions—and have no private way to track whether help was actually dispatched or held.
2. **Unsafe Routes & Double-Spent Stock:** Standard AI chat helpers can recommend flooded underpasses or double-allocate scarce medical supplies when multiple coordinators review requests concurrently.
3. **Zero-Data Driver Dead Zones:** Field convoy drivers lose 4G/5G connectivity and need an error-checked, single-segment SMS brief that decodes completely offline.

## Approach & Logic

- **Save Before AI & Private Citizen Tracking:** Citizen requests persist to SQLite (WAL mode) immediately on submit (`POST /api/incidents`), issuing a reference (`CNV-XXXXXX`) and a bearer tracking link (`/track/[token]`) whose SHA-256 hash is stored server-side.
- **4-Agent Adversarial Swarm + Hard Server Guards:** `TriageAgent`, `HazardAgent` (live Open-Meteo Chennai weather + optional photo vision + operator road reports), `InventoryAgent` (Guindy `MAA-RELIEF` stock limits), and `DispatchAgent` run with strict Zod validation. Conditional SQLite `BEGIN IMMEDIATE` transactions guarantee single-reservation stock atomicity even under concurrent retries.
- **Zero Hardcoded Fake AI Responses:** Live Gemini calls run server-side with `10s`/`18s` timeouts. When unconfigured or unavailable, the system degrades transparently to deterministic rule-based triage (`RULES`) or an isolated, clearly labeled Stage Demo exercise (`DEMO`).
- **Offline 160-Char GSM-7 Driver SMS Codec:** Verified dispatches compress into `<= 160` GSM-7 ASCII characters with a CRC-16/CCITT-FALSE checksum and decode offline at `/driver` with a 7-field packet breakdown.

## How the Solution Works

1. **Citizen (`/` & `/track/[token]`):** Submits an emergency report via text, Web Speech mic, or audio clip (`/api/audio-triage`) in Tamil, Tanglish, or English with a landmark or optional pin. The request saves before AI runs and produces a private tracker showing plain-language states (`Received`, `Under Review`, `Awaiting Clearance/Supplies`, `Help Assigned`, `On the Way`, `Delivered`) plus allocated vs. remaining pending supplies.
2. **Coordinator (`/coordinator`):** Views the prioritized incident queue, edits road reports (`CLEAR`, `FLOODED`, `CLOSED`, `UNKNOWN`), optionally attaches a road photo for Gemini Vision analysis, triggers the 4-agent swarm assessment (`/api/coordinator` or `/api/swarm`), and confirms dispatch (atomically reserving warehouse stock) before recording departure and delivery.
3. **Driver (`/driver`):** Loads `/driver` once before entering flood dead zones, pastes the `<= 160`-char checksummed SMS dispatch string, verifies its CRC-16 integrity, and reads the readable route, priority, cargo, and hazard warning offline.

```mermaid
flowchart TD
    Citizen["Citizen (/ & /track/[token])"] -->|"POST /api/incidents (Zod)"| DB["SQLite WAL Store (node:sqlite)"]
    Coord["Coordinator (/coordinator)"] -->|"Session / X-Convoy-Exercise"| CoordAPI["/api/coordinator"]
    CoordAPI -->|"BEGIN IMMEDIATE + Assessment"| Swarm["4-Agent Swarm (Triage -> Hazard -> Inventory -> Dispatch)"]
    Weather["Open-Meteo Chennai (3s timeout)"] --> Swarm
    Swarm -->|"Conditional Stock Update (MAA-RELIEF)"| DB
    Swarm -->|"<=160-Char GSM-7 + CRC-16"| SMS["Offline Driver Decoder (/driver)"]
    DB -->|"Sanitized Projection (no-store)"| Citizen
```

## Repository Structure

```text
src/
├── app/
│   ├── page.tsx                       # Public citizen Request Help intake (/ and /?demo=1)
│   ├── track/[token]/page.tsx         # Private citizen status tracker (sanitized projection)
│   ├── coordinator/page.tsx           # Protected responder queue & map-centered detail console
│   ├── driver/page.tsx                # Offline 160-char GSM-7 SMS decoder & 7-field inspector
│   ├── error.tsx / layout.tsx         # Error boundary, skip-to-content a11y, metadata
│   └── api/
│       ├── audio-triage/route.ts      # POST Gemini multimodal voice-note transcription & language detect
│       ├── incidents/route.ts         # POST citizen or Stage Demo SOS (saves before AI)
│       ├── tracking/[token]/route.ts  # GET sanitized status projection (SHA-256 token lookup)
│       ├── coordinator/route.ts       # GET/POST coordinator queue & lifecycle actions
│       ├── coordinator/session/       # POST/DELETE HMAC-signed HttpOnly session cookie
│       ├── swarm/route.ts             # POST single-incident 4-agent swarm assessment
│       ├── swarm/batch/route.ts       # POST priority-arbitrated multi-SOS batch assessment
│       ├── warehouse/route.ts         # GET/POST Chennai hub stock ledger
│       └── weather/route.ts           # GET live Open-Meteo Chennai telemetry
├── components/
│   ├── CitizenIntake.tsx              # Tamil/English/Tanglish SOS form + Stage Demo launch
│   ├── VoiceIntakeControls.tsx        # Web Speech + Gemini multimodal audio SOS recording
│   ├── CitizenTracking.tsx            # Plain-language timeline + assigned vs pending cargo
│   ├── Coordinator.tsx / IncidentDetail.tsx # Queue, triage overrides, dispatch/hold
│   ├── RoadReportEditor.tsx           # Candidate road editor & Gemini Vision photo upload
│   ├── ReliefMap.tsx                  # Client-only Leaflet OSM dark map + OSRM polylines
│   ├── DriverDecoder.tsx              # Zero-internet SMS brief & CRC-16 field anatomy
│   └── ConvoyShell.tsx / CargoList.tsx / client-request.ts
└── lib/
    ├── swarm.ts                       # 4-agent Gemini JSON pipeline, hard vetoes, batch arbitration
    ├── incident-store.ts              # SQLite WAL persistence & atomic conditional stock updates
    ├── incidents.ts                   # Lifecycle Zod schemas, capability tokens, projections
    ├── coordinator-auth.ts            # Timing-safe access key & HMAC-SHA256 session cookies
    ├── sms-codec.ts                   # <=160-char GSM-7 encoder, decoder, CRC-16 & field inspector
    ├── chennai.ts / weather.ts / routing.ts # Chennai landmarks, Open-Meteo, OSRM routing
    ├── google-maps.ts                 # Turn-by-turn Google Maps deep-link generator
    ├── warehouse-store.ts / rate-limit.ts / schemas.ts / types.ts / fallbacks/swarm.ts
scripts/
└── deploy-cloudrun.sh                 # 1-command Google Cloud Run deployment (with Dockerfile)
tests/
├── incidents.test.ts                  # Citizen/Coordinator/Driver lifecycle & SQLite concurrency
├── swarm.test.ts                      # Validation, SMS codec, vetoes, vision, batch & rate limits
└── api-coverage.test.ts               # Auth session, warehouse, multiHub swarm, batch & error paths
docs/
├── PRD.md / ARCHITECTURE.md / PROMPT_LOG.md / TASKS.md / PITCH.md
```

## Tech Stack

- **Framework & Language:** Next.js `16.5.1` (App Router), React `19.3.1`, TypeScript (`strict: true`)
- **Database & Auth:** Node built-in `node:sqlite` (WAL + `BEGIN IMMEDIATE`), HMAC-SHA256 `HttpOnly; SameSite=Strict` coordinator session cookies, SHA-256 hashed capability tokens
- **AI, Audio & Vision:** `@google/genai`, `zod` (Gemini structured JSON, inline multimodal audio SOS transcription via `/api/audio-triage`, and road hazard photo vision via `HazardAgent`)
- **Mapping, Navigation & Cloud:** `leaflet`, OpenStreetMap tiles, OSRM Driving API (`src/lib/routing.ts`), Google Maps turn-by-turn handoff links (`src/lib/google-maps.ts`), Open-Meteo Forecast API (`src/lib/weather.ts`), and **Google Cloud Run** (`Dockerfile`, `output: "standalone"`, `scripts/deploy-cloudrun.sh`)
- **Testing & Quality:** `vitest`, `@vitest/coverage-v8`, `eslint` (`eslint-config-next`)

## Setup & Commands

```bash
npm install
cp .env.example .env.local
```

Configure `.env.local` (never commit):

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
COORDINATOR_ACCESS_KEY=your_long_random_coordinator_secret
```

### Run & Verify

```bash
npm run dev           # Local dev server (http://localhost:3000)
npm run lint          # ESLint (0 errors, 0 warnings)
npm run typecheck     # TypeScript strict check
npm run test:coverage # Vitest + V8 coverage
npm run build         # Production build
npm run start         # Production server
```

## Verified Test & Smoke Results

- **`npm run lint`:** Passed (`0` errors, `0` warnings, zero `eslint-disable` comments).
- **`npm run typecheck`:** Passed (`tsc --noEmit`, `0` errors).
- **`npm run test:coverage`:** `3` test files, **`26/26` tests passed** (`92.13%` statements, `93.15%` lines, `96.59%` functions across `src/lib` and `src/app/api`):
  - [tests/incidents.test.ts](tests/incidents.test.ts) (`5/5`): Tamil numerals & Tanglish fallback parsing, capability isolation (`demoAccess` rejected on `/api/tracking`, `tracking` rejected on `/api/coordinator`), full `RECEIVED -> WAITING -> REVIEW -> ASSIGNED -> EN_ROUTE -> DELIVERED` lifecycle, idempotent concurrent retries, cross-connection SQLite stock serialization, and stale/vetoed route rejection.
  - [tests/swarm.test.ts](tests/swarm.test.ts) (`17/17`): Zod intake/photo magic-byte validation, GSM-7 160-char SMS round-trip & 7-field anatomy inspection, CRC-16 tamper rejection, stock math, sequential 4-agent veto overrides, severe weather holds, malformed-JSON degradation, sliding-window rate limiter (`429`), Gemini Vision `photoFindings`, Gemini multimodal audio intake (`/api/audio-triage`), Google Maps handoff URLs, batch priority arbitration (`P1 > P2`), OSRM GeoJSON conversion/fallback, and `/api/weather` error degradation.
  - [tests/api-coverage.test.ts](tests/api-coverage.test.ts) (`4/4`): Coordinator session cookie auth/logout (`GET/POST/DELETE /api/coordinator/session`), `/api/warehouse` auth & restock, `/api/swarm` `multiHub` failover (`MAA-RELIEF -> MAA-SOUTH`) + `withWarehouseLock` serialization, `/api/swarm/batch` live/demo validation, and `/api/incidents` error handling + SQLite `queueSummaries()`.
- **`npm run build`:** Passed cleanly (`/`, `/coordinator`, `/driver`, `/track/[token]`, and all 9 API routes).
- **Live HTTP Smoke Check (`next start`):** Verified security headers (`nosniff`, `DENY`, `no-referrer`), live Chennai Open-Meteo telemetry (`29.1°C`, `57% RH`), and the complete Stage Demo lifecycle from `POST /api/incidents` (`201`) -> concurrent `assign` (`200`/`200` idempotent) -> `depart` (`EN_ROUTE`) -> `deliver` (`DELIVERED`) with `74`-char SMS and `{ insulinPacks: 1 }` remaining pending.

## Security & Accessibility

- **Security Headers & Rate Limiting:** `next.config.ts` sets `Content-Security-Policy` (no `'unsafe-eval'` in production), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`; `/api/incidents`, `/api/coordinator/session`, `/api/audio-triage`, `/api/swarm`, and `/api/swarm/batch` enforce sliding-window rate limits (`429`).
- **Capability & Session Isolation:** Citizen tracking tokens and coordinator exercise tokens are SHA-256 hashed at rest and strictly separated; `/coordinator` requires `COORDINATOR_ACCESS_KEY` when outside an exercise link; Leaflet popups construct DOM nodes via `textContent` (no HTML injection).
- **Accessibility:** Skip-to-content link, semantic `<header>`, `<main>`, `<nav>`, `<aside>`, `<section>`, `<article>` landmarks, `aria-label` / `aria-pressed` / `role="alert"` / `role="status"` attributes, and keyboard `focus-visible` outlines.

## Assumptions & Current Limitations

- **Assumptions Made:**
  - **Operator-Verified Road Safety:** Open-Meteo supplies city-level rainfall telemetry, not street-by-street flood depth; `HazardAgent` therefore treats operator road reports (or flagged Stage Demo roads) as authoritative clearance evidence and vetoes unverified/flooded routes rather than claiming live physical passability.
  - **Manual SMS Carrier Handoff:** This MVP formats, checksums, and decodes the `<= 160`-char GSM-7 SMS packet locally so no external telecom gateway credentials are required; coordinators relay the copied SMS over any phone/radio channel.
  - **Offline Driver Preload:** Drivers open `/driver` once while online so the client decoder bundle works afterward without mobile internet.
  - **Single Relief Hub Lifecycle Allocation:** Live citizen incidents allocate one convoy per incident from the primary Chennai warehouse ledger without exposing multi-vehicle GPS telemetry.
- **Live Gemini Quota Requirement:** Live `GEMINI` mode requires an active `GEMINI_API_KEY` with available quota; without one, assessments transparently run in `DEGRADED` (`RULES`) mode or `DEMO` mode.
- **Single-Host SQLite Persistence:** `CONVOY_DB_PATH` requires a single shared local/mounted disk volume across serving processes.
- **Browser Visual Verification:** Automated headless Chrome inspection in this environment was blocked by macOS `DevToolsActivePort` permissions (`EPERM`); API routes, SSR HTML, and SQLite state transitions were verified live via `next start`.

## Demo Walkthrough (`/?demo=1`)

1. Open `http://localhost:3000/?demo=1` and click **Request Help (Launch Stage Demo)** to create an isolated Velachery Tamil SOS (`CNV-XXXXXX`).
2. Open the **Private Status Tracker** (`/track/[token]`) in one tab and **Open Coordinator Exercise** (`/coordinator?exercise=...`) in a second tab.
3. In Coordinator, click **Run 4-Agent Assessment** (`underpass` is vetoed, `alternate` is cleared with partial cargo and `1` insulin pack short), click **Confirm Dispatch & Reserve Stock**, copy the `74`-char SMS, and decode it offline at `/driver`.
4. Click **Confirm Departure** and **Record Delivery** in Coordinator and watch Citizen status advance to **On the Way** and **Delivered** while preserving the `1 Insulin pack` still pending.
