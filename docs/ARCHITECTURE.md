# System Architecture — Chaos-to-Convoy

> **Status:** Locked (v1.0) — Architecture specification for PromptWars.

## 1. Tech Stack & Boundaries

- **Framework:** Next.js (App Router) + React + TypeScript (`strict: true`)
- **Styling & Icons:** Tailwind CSS + `lucide-react` (semantic HTML5 landmarks, WCAG AA contrast, full keyboard/screen-reader a11y)
- **Mapping & Road Routing:** `leaflet` (`@types/leaflet`) rendered client-side (`dynamic(..., { ssr: false })`) using OpenStreetMap tiles (`tile.openstreetmap.org`) with a dark-mode CSS filter and OSRM driving GeoJSON polylines (`src/lib/routing.ts`, 3s timeout + waypoint fallback) centered on Bengaluru (`12.9516° N, 77.5846° E`)
- **AI Layer:** Google Gemini SDK (`@google/genai`), server-only inside API routes (`GEMINI_API_KEY` never exposed to client)
- **Live Weather Data:** Open-Meteo Forecast API (`https://api.open-meteo.com/v1/forecast?latitude=12.9716&longitude=77.5946&current=temperature_2m,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m`)
- **Validation:** `zod` runtime validation on all API inputs, Open-Meteo payloads, OSRM responses, Gemini structured JSON outputs, and SMS codec payloads
- **Testing:** `vitest` + `@vitest/coverage-v8` + `@vitest/ui` for automated unit/integration tests and V8 coverage
- **Stage-1 Grader Policy:** **Zero hardcoded fake AI responses.** Gemini calls execute live with strict `AbortController` timeouts (`10s` text / `18s` multimodal). If Gemini is unreachable or unconfigured, the server surfaces a clear degraded/error state or executes explicitly labeled deterministic rule-based parsing—never masquerading canned JSON as AI output.

## 2. System Flow

```mermaid
flowchart TD
    User["EOC Coordinator / Driver"] --> Intake["Chaos Intake UI (Text / Voice / Optional Photo)"]
    Intake -->|"POST /api/swarm (Zod Validated)"| Orchestrator["Swarm Orchestrator (Server)"]
    Orchestrator --> Triage["1. TriageAgent (Gemini Structured JSON)"]
    Orchestrator --> Weather["Open-Meteo Bengaluru Live Weather"]
    Weather --> Hazard["2. HazardAgent (Weather + Optional Photo Vision)"]
    Orchestrator --> Inventory["3. InventoryAgent (Stock Review + Hard Limits)"]
    Triage --> Dispatch["4. DispatchAgent (Proposed Resolution + Server Checks)"]
    Hazard -->|"Safety / Route Veto"| Dispatch
    Inventory -->|"Stock Scarcity Veto"| Dispatch
    Dispatch --> Codec["160-Char Offline SMS Encoder"]
    Dispatch --> MapUI["Bengaluru Leaflet Map + Agent Trace UI"]
    Codec --> Decoder["Offline SMS Decoder (Zero-Internet Driver View)"]
```

## 3. Gemini API & Adversarial Swarm Sequence

```mermaid
sequenceDiagram
    participant U as Coordinator UI
    participant API as POST /api/swarm
    participant G as Gemini (@google/genai)
    participant OM as Open-Meteo Bengaluru
    participant INV as Inventory Ledger
    participant SMS as 160-Char SMS Codec

    U->>API: SOS, route reports, optional hazard photo (Zod validated)
    par Triage and live weather
        API->>G: TriageAgent (structured JSON, 10s)
        API->>OM: Bengaluru precipitation, rain, wind, and WMO code (3s)
    end
    API->>G: HazardAgent (weather and road evidence, 10s text or 18s with photo)
    API->>INV: Compute cargo, shortages, and projected remaining stock
    API->>G: InventoryAgent (review stock conflicts, 10s)
    API->>G: DispatchAgent (propose eligible route or hold, 10s)
    alt An eligible route and cargo exist
        API->>SMS: Encode verified manifest into a single GSM-7 segment
    end
    API-->>U: 200 OK (dispatch or hold, audit trail, weather, and stock calculation)
```

## 4. Data Schema

```mermaid
erDiagram
    SOS_INTAKE ||--|| TRIAGE_REPORT : "parsed_into"
    WEATHER_SNAPSHOT ||--|| HAZARD_ASSESSMENT : "informs"
    RELIEF_HUB ||--o{ INVENTORY_ITEM : "stocks"
    TRIAGE_REPORT ||--|| DISPATCH_DECISION : "requests"
    HAZARD_ASSESSMENT ||--o{ DISPATCH_DECISION : "vetoes_or_clears"
    INVENTORY_ITEM ||--o{ DISPATCH_DECISION : "caps_or_clears"
    DISPATCH_DECISION ||--|| SMS_PACKET : "encodes_to"

    SOS_INTAKE {
        string sosText
        string languageHint
        string photoDataUrl
        string photoRouteId
        routeReport[] routes
    }

    TRIAGE_REPORT {
        string locality
        string priority
        string incidentType
        number affectedCount
        inventoryItem requiredSupplies
    }

    HAZARD_ASSESSMENT {
        routeVeto[] vetoes
        string reason
    }

    DISPATCH_DECISION {
        string hubId
        string status
        string routeId
        manifest manifest
        agentMessage[] auditTrail
        string smsPacket
    }

    SMS_PACKET {
        string raw160
        number length
        string checksum
    }
```

## 5. Module Layout (`src/`)

- `src/app/` — App Router pages (`page.tsx`, `error.tsx`), layout, global styles, and Route Handlers (`/api/swarm`, `/api/weather`, `/api/warehouse`)
- `src/lib/schemas.ts` and `src/lib/types.ts` — Shared runtime Zod schemas and inferred TypeScript types
- `src/lib/swarm.ts` — Server-side sequential Gemini swarm (`TriageAgent` -> `HazardAgent` -> `InventoryAgent` -> `DispatchAgent`), hard route/weather guards, and stock math
- `src/lib/warehouse-store.ts` — In-memory `BLR-RELIEF` stock ledger supporting cumulative depletion and restock across dispatches
- `src/lib/weather.ts`, `src/lib/routing.ts`, and `src/lib/fallbacks/swarm.ts` — Open-Meteo Bengaluru weather, OSRM road-geometry routing, and deterministic degraded/demo rules
- `src/lib/sms-codec.ts` — Offline GSM-7 `<= 160`-character encoder and decoder with CRC-16/CCITT-FALSE checksum
- `src/lib/bengaluru-data.ts` — Client-safe Bengaluru hubs, incident coordinates, and flood scenario presets
- `src/components/` — `WarRoomClient`, `TopTelemetryBar`, `ChaosIntakePanel`, `AgentDispatchPanel`, and client-only `BengaluruMapCanvas`

## 6. Swarm, Weather & Warehouse APIs

Send `POST /api/swarm` with `sosText` and optional `languageHint` (`en`, `hinglish`, or `kn`). Supply candidate `routes` with unique `id` values, SMS-compatible `directions` of at most 80 characters, and a current operator `condition` of `CLEAR`, `FLOODED`, `CLOSED`, or `UNKNOWN`. A route can include a `note`. A JPEG, PNG, or WebP `photoDataUrl` up to 2 MiB can be paired with a `photoRouteId`.

The server excludes every route without operator clearance and applies additional road, weather, and Gemini vetoes. If no eligible route remains (or zero requested cargo is available), the response contains a `HOLD` decision with a null SMS packet. The `BLR-RELIEF` hub initializes with 1 insulin pack, 2 rescue boats, and 3 food crates; non-demo `DISPATCH` responses commit remaining stock to the in-memory ledger (`GET /api/warehouse` reads current stock; `POST /api/warehouse` resets it). Live Bengaluru weather is exposed via `GET /api/weather`.

A response identifies its mode as `LIVE`, `DEGRADED`, or `DEMO`. Stage Demo Mode is available by posting `{}` to `/api/swarm?demo=1` (non-mutating against live warehouse stock). The preset and its SMS are labeled as demo data.
