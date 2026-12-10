# Chaos-to-Convoy

Offline-first, adversarial multi-agent flood relief coordination system across **Citizen**, **Coordinator**, and **Driver** roles (Chennai as the primary exercise city).

> **Live Deployment:** https://chaos-to-convey-karan.vercel.app (Stage Demo: https://chaos-to-convey-karan.vercel.app/?demo=1) · **Engineering Walkthrough:** [LinkedIn Post](https://www.linkedin.com/feed/update/urn:li:activity:7536741029396422656/) · Run locally with `npm run build && npm run start` (set `GEMINI_API_KEY` + `COORDINATOR_ACCESS_KEY` in `.env.local` for live mode).

**Quick Links:** [Product Requirements (`docs/PRD.md`)](docs/PRD.md) · [System Architecture (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md) · [Prompt & Engineering Log (`docs/PROMPT_LOG.md`)](docs/PROMPT_LOG.md)

---

## Evaluation Criteria Map

| Criterion | Where to look | Evidence |
| --- | --- | --- |
| **Problem Statement Alignment** | [Chosen Vertical](#chosen-vertical), [`docs/PRD.md`](docs/PRD.md) | Citizen → Coordinator → Driver flood-relief swarm: multilingual SOS intake, 4-agent dispatch with route vetoes, offline driver SMS. |
| **Code Quality** | `src/lib/*`, `src/components/*`, [`eslint.config.mjs`](eslint.config.mjs), [`tsconfig.json`](tsconfig.json) | Single-responsibility modules (domain, AI, persistence, codec, UI). TypeScript `strict: true`, zero `any`, ESLint clean. Shared helpers such as `errorName` (`src/lib/errors.ts`) and `errorJson` (`src/lib/http.ts`). Zod validates every external input and AI JSON output (`src/lib/schemas.ts`, `src/lib/incidents.ts`). |
| **Security** | `src/lib/coordinator-auth.ts`, `src/lib/rate-limit.ts`, `src/lib/http.ts`, [`next.config.ts`](next.config.ts) | Timing-safe access key, revocable HttpOnly SameSite=Strict sessions, SHA-256 hashed tracking tokens, per-endpoint rate limits, request size caps, CSP, HSTS, frame and sniffing protection, no secrets in the client, log-safe error names only. |
| **Efficiency** | `src/lib/incident-store.ts`, `src/lib/swarm.ts`, `src/lib/sms-codec.ts` | SQLite WAL with `BEGIN IMMEDIATE` conditional stock updates (no double-spend), bounded Gemini and weather timeouts with deterministic fallbacks, a single 160-char GSM-7 SMS segment, and service-worker caching of `/driver`. |
| **Testing** | [`tests/`](tests), [`.github/workflows/verify.yml`](.github/workflows/verify.yml), `scripts/smoke-*.mjs` | 53 Vitest tests across 7 suites (lifecycle, concurrency, swarm vetoes, SMS codec, auth, request boundaries, views). V8 coverage, stock-race and restart smoke scripts. Chromium and axe journeys run in CI. |
| **Accessibility** | `src/app/layout.tsx`, `src/components/*`, [`scripts/check-accessibility.mjs`](scripts/check-accessibility.mjs) | Skip link, per-role page titles, ARIA live/alert regions, focus management on receipt, labelled controls, WCAG AA contrast, axe checks at 375px and 1440px in CI. |
| **Google Services** | `src/lib/gemini.ts`, `src/app/api/audio-triage`, `Dockerfile`, `scripts/deploy-cloudrun.sh` | Gemini structured JSON triage, multimodal audio transcription and road-photo vision, and a Google Cloud Run deployment. |

## Chosen Vertical

**Disaster Response & Emergency Supply-Chain Logistics — *Autonomous Emergency Response & Supply Chain Logistics Swarm*** (offline-first urban flood relief coordination across **Citizen**, **Coordinator**, and **Driver** roles, with **Chennai** as the primary active city).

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
2. **Coordinator (`/coordinator`):** Views the prioritized incident queue, edits road reports (`CLEAR`, `FLOODED`, `CLOSED`, `UNKNOWN`), optionally attaches a road photo for Gemini Vision analysis, triggers the 4-agent swarm assessment (`/api/coordinator`), and confirms dispatch (atomically reserving warehouse stock and releasing the driver SMS) before recording departure and delivery.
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
│       ├── coordinator/session/       # POST/DELETE revocable HttpOnly session cookie
│       ├── swarm/route.ts             # POST single-incident 4-agent swarm assessment
│       ├── swarm/batch/route.ts       # POST priority-arbitrated multi-SOS batch assessment
│       ├── warehouse/route.ts         # GET authoritative Chennai warehouse balance
│       └── weather/route.ts           # GET live Open-Meteo Chennai telemetry
├── components/
│   ├── CitizenIntake.tsx              # Tamil/English/Tanglish SOS form + Stage Demo launch
│   ├── VoiceIntakeControls.tsx        # Web Speech + Gemini multimodal audio SOS recording
│   ├── CitizenTracking.tsx            # Plain-language timeline + assigned vs pending cargo
│   ├── Coordinator.tsx / IncidentDetail.tsx # Queue, triage overrides, dispatch/hold
│   ├── RoadReportEditor.tsx           # Candidate road editor & Gemini Vision photo upload
│   ├── ReliefMap.tsx                  # Leaflet location reference and demo road schematic
│   ├── DriverDecoder.tsx              # Zero-internet SMS brief & CRC-16 field anatomy
│   └── ConvoyShell.tsx / CargoList.tsx / client-request.ts
└── lib/
    ├── swarm.ts                       # 4-agent Gemini JSON pipeline, hard vetoes, batch arbitration
    ├── incident-store.ts              # SQLite WAL persistence & atomic conditional stock updates
    ├── incidents.ts                   # Lifecycle Zod schemas, capability tokens, projections
    ├── coordinator-auth.ts            # Timing-safe access key and revocable SQLite-backed sessions
    ├── sms-codec.ts                   # <=160-char GSM-7 encoder, decoder, CRC-16 & field inspector
    ├── chennai.ts / weather.ts / routing.ts # Chennai landmarks, Open-Meteo, hub distance
    ├── demo-hubs.ts / rate-limit.ts / schemas.ts / types.ts / fallbacks/swarm.ts
scripts/
└── deploy-cloudrun.sh                 # Synthetic exercise deployment to Cloud Run (with Dockerfile)
tests/
├── incidents.test.ts                  # Citizen/Coordinator/Driver lifecycle & SQLite concurrency
├── swarm.test.ts                      # Validation, SMS codec, vetoes, vision, batch & rate limits
└── api-coverage.test.ts               # Auth, warehouse, read-only previews, batch simulation
docs/
├── PRD.md / ARCHITECTURE.md / PROMPT_LOG.md / TASKS.md / PITCH.md
```

## Tech Stack

- **Framework & Language:** Next.js `16.5.1` (App Router), React `19.3.1`, TypeScript (`strict: true`)
- **Database & Auth:** Node built-in `node:sqlite` (WAL + `BEGIN IMMEDIATE`), opaque `HttpOnly; SameSite=Strict` coordinator cookies with keyed digests in SQLite, SHA-256 hashed capability tokens
- **AI, Audio & Vision:** `@google/genai`, `zod` (Gemini structured JSON, inline multimodal audio SOS transcription via `/api/audio-triage`, and road hazard photo vision via `HazardAgent`)
- **Mapping, Navigation & Cloud:** `leaflet`, OpenStreetMap tiles, Open-Meteo Forecast API (`src/lib/weather.ts`), and **Google Cloud Run** (`Dockerfile`, `output: "standalone"`, `scripts/deploy-cloudrun.sh`)
- **Testing & Quality:** `vitest`, `@vitest/coverage-v8`, `eslint` (`eslint-config-next`)

## Setup & Commands

```bash
npm ci
cp -n .env.example .env.local
```

Set a private random coordinator key and your Gemini API key in `.env.local`. Stage Demo works with both values empty.

```env
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
COORDINATOR_ACCESS_KEY=
```

### Run & Verify

```bash
npm run dev           # Local dev server (http://localhost:3000)
npm run lint          # ESLint (0 errors, 0 warnings)
npm run typecheck     # TypeScript strict check
npm run test:coverage # Vitest + V8 coverage
npm run build         # Production build
npm run start         # Production server
node scripts/smoke-restart.mjs # Check the built app across a process restart
```

## Verification

- `npm run test:coverage` runs Vitest. Its V8 percentages cover the domain library and API handlers. Separate view and microphone tests run in the same suite.
- After a production build, run `node scripts/smoke-stock-race.mjs`. Two coordinator processes compete for one insulin pack. The check requires one confirmed assignment, a conflict for the other request, and a balanced ledger.
- Run `node scripts/smoke-restart.mjs` to verify a blocked-road hold, alternate, partial assignment, and the same tracking link and SMS after a process restart. Both scripts create temporary databases.
- For Chromium, run `npx playwright install chromium`, start the local app, then run `npm run test:a11y -- http://localhost:3000`. It exercises separate citizen and coordinator sessions at 375px and 1440px, keyboard focus, axe rules, stale tracking, and a driver decode after disconnecting. The GitHub verification workflow runs these checks on a Linux runner.
- The two-device reviewer walkthrough is in [the Chennai pitch guide](docs/PITCH.md).

## Where to run the app

Run a durable single-host installation by keeping the same private `CONVOY_DB_PATH` on persistent disk. For Docker, bind a named volume to the writable SQLite directory:

```sh
docker build -t chaos-to-convoy .
docker run --rm --name convoy -p 127.0.0.1:8080:8080 \
  --env-file .env.local \
  -e CONVOY_DB_PATH=/var/lib/convoy/convoy.sqlite \
  -v convoy-data:/var/lib/convoy chaos-to-convoy
```

Reuse `convoy-data` after stopping or replacing the container. Keep the database and WAL on the same volume. Use HTTPS for a remote live installation.

The supplied Vercel and Cloud Run configurations use ephemeral storage by default. Set `CONVOY_DEMO_ONLY=1` for a public exercise so it accepts only synthetic reports. For a live public deployment, use a durable transactional store.

## Security & Accessibility

- Citizen tracking reads a limited SQL projection. Coordinator sign-out revokes that session in SQLite. Sessions expire after eight hours. Rotating the access key invalidates all existing staff sessions. Staff using cookies from the earlier release must sign in once after this update.
- Rate limits apply per endpoint and process. By default, clients share that endpoint’s budget. For per-client limits, set `CONVOY_TRUSTED_IP_HEADER` only behind an ingress that overwrites that header with one verified IP and prevents direct origin access. JSON endpoints require `application/json`.
- Production responses set HSTS, block framing, disable content sniffing, and suppress referrers. The CSP allows same-origin form submission.
- Each role has its own page title. Keyboard users can skip to the main content. The saved receipt receives focus. Tracking reports a failed refresh while keeping the last known status visible, and the driver decoder associates invalid packets with their error.

## Assumptions & Current Limitations

- **Assumptions Made:**
  - **Operator-Verified Road Safety:** Open-Meteo supplies city-level rainfall telemetry, not street-by-street flood depth; `HazardAgent` therefore treats operator road reports (or flagged Stage Demo roads) as authoritative clearance evidence and vetoes unverified/flooded routes rather than claiming live physical passability.
  - **Manual SMS Carrier Handoff:** This MVP formats, checksums, and decodes the `<= 160`-char GSM-7 SMS packet locally so no external telecom gateway credentials are required; coordinators relay the copied SMS over any phone/radio channel.
  - **Offline Driver Cache (`/sw.js`):** Drivers open `/driver` once while online to cache the decoder route and static bundle via a dedicated Service Worker, allowing reloads and decoding without mobile internet. Also supports `?sms=...` prefill and `sms:` mobile app handoff directly from Coordinator.
  - **Single Relief Hub Lifecycle Allocation:** Live citizen incidents allocate one convoy per incident from the primary Chennai warehouse ledger without exposing multi-vehicle GPS telemetry.
- **Live Gemini Quota Requirement:** Live `GEMINI` mode requires an active `GEMINI_API_KEY` with available quota; without one, assessments transparently run in `DEGRADED` (`RULES`) mode or `DEMO` mode.
- **Single-Host SQLite Persistence:** `CONVOY_DB_PATH` requires a single shared local/mounted disk volume across serving processes.
- **Browser Visual Verification:** Automated headless Chrome inspection in this environment was blocked by macOS `DevToolsActivePort` permissions (`EPERM`); API routes, SSR HTML, and SQLite state transitions were verified live via `next start`.

## Demo Walkthrough (`/?demo=1`)

1. Open `http://localhost:3000/?demo=1` and click **Send demo request** to create an isolated Velachery Tamil SOS (`CNV-XXXXXX`).
2. Open the **Open status tracker** (`/track/[token]`) in one tab and **Open coordinator exercise** (`/coordinator?exercise=...`) in a second tab.
3. In Coordinator, click **Run 4-Agent Assessment** (`underpass` is vetoed, `alternate` is cleared with partial cargo and `1` insulin pack short), click **Confirm Dispatch & Reserve Stock**, copy the confirmed SMS, and decode it offline at `/driver`.
4. Click **Confirm Departure** and **Record Delivery** in Coordinator and watch Citizen status advance to **On the Way** and **Delivered** while preserving the `1 Insulin pack` still pending.
