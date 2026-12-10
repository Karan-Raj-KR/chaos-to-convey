# Product Requirements Document (PRD) — Chaos-to-Convoy

> **Status:** Locked (v1.0) — Pre-scaffold specification for PromptWars.

## 1. Problem Statement

- **Challenge Summary:** During severe Bengaluru monsoon floods (e.g., Bellandur, Koramangala, Silk Board, Whitefield, Yelahanka), emergency helplines are flooded with unstructured, panicked messages in English, Hinglish, and Kannada—while responders face blocked waterlogged roads, depleted relief hub stocks, and dead mobile internet in the field.
- **Why Existing Solutions Fail:** Generic chat or static spreadsheets cannot simultaneously parse multilingual SOS chaos, check real-time local flood weather, enforce hard warehouse scarcity limits, and deliver ultra-compact offline dispatch instructions to drivers with zero cellular data.

## 2. Target User

- **Primary Persona:** Emergency Operations Center (EOC) coordinator & field relief convoy drivers in Bengaluru.
- **Core Job-to-be-Done:** When chaotic multilingual flood SOS reports arrive during a storm, I want an adversarial multi-agent pipeline to verify hazards and inventory before dispatching a safe convoy—and encode that dispatch into a 160-character offline SMS—so relief reaches victims fast without sending trucks into flooded dead-ends or out-of-stock hubs.

## 3. Main "Wow" Feature

- **4-Agent Adversarial Swarm + Live Bengaluru Map + 160-Char Offline SMS Codec:**
  1. **Multilingual / Voice Chaos Intake:** Accepts raw English, Hinglish, or Kannada SOS text (with optional voice dictation and optional road hazard photo).
  2. **Adversarial Swarm Resolution:** `TriageAgent`, `HazardAgent` (live Open-Meteo Bengaluru weather + optional road photo vision), `InventoryAgent` (hard scarcity limits across relief hubs), and `DispatchAgent` (resolves vetoes with explicit conflict trace).
  3. **Live Bengaluru Leaflet Map:** Visualizes incident pin, hub origin, hazard zones, and resolved convoy route.
  4. **160-Char Offline SMS Encoder & Decoder:** Compresses the dispatch order into <= 160 ASCII characters for zero-internet driver phones and decodes it offline back into a structured manifest.

## 4. 3-Hour MVP Scope (Must-Haves Only)

1. **Scaffold & Strict Foundation (Setup):** Next.js App Router + TypeScript (`strict: true`) + Tailwind CSS + Zod + Leaflet + `@google/genai` + Vitest unit testing.
2. **Chaos Intake & Validation:** Semantic, accessible intake form with Zod schema validation (`sosText`, optional photo upload with MIME/size guards, optional voice-to-text).
3. **4-Agent Adversarial Swarm Pipeline:**
   - `TriageAgent` (Gemini structured JSON extraction).
   - `HazardAgent` (live Open-Meteo Bengaluru API + optional Gemini Vision hazard check; issues route/safety vetoes).
   - `InventoryAgent` (deterministic relief hub stock ledger enforcing hard scarcity limits; issues allocation vetoes).
   - `DispatchAgent` (veto resolution & final convoy plan).
4. **Offline SMS Codec:** Deterministic `<= 160` character encoder and bidirectional decoder with checksum & Vitest unit test suite.
5. **Live Map & Stage-1 Compliance:** Interactive Bengaluru Leaflet map, high-contrast semantic HTML/a11y UI, explicit loading/streaming states, and **zero hardcoded fake AI responses** (real Gemini calls with strict timeouts and honest deterministic non-AI / explicit error states when offline).

## 5. What We Are Cutting (Out of Scope)

- [ ] User authentication, RBAC, or multi-city tenancy (Bengaluru-only relief hubs and coordinates).
- [ ] External database (use in-memory / typed seed hub inventory state for MVP).
- [ ] Real Twilio/SMS gateway billing integration (render copyable 160-char SMS frame + interactive offline decoder).
- [ ] Multi-day historical analytics, PDF exports, or complex admin inventory CRUD.
