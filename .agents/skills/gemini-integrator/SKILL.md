---
name: gemini-integrator
description: >-
  Use this skill when wiring up Google Gemini API endpoints or AI features.
  Implements server-only Gemini calls with structured JSON schemas, streaming,
  multimodal vision or audio support, strict timeouts, and deterministic mock fallbacks.
---

# Gemini Integrator

Wire up Google Gemini API capabilities cleanly, strictly typed, and demo-proof.

## Steps

1. **Check Context & Environment**
   - Query `graphify-out/` if it exists, and inspect `docs/ARCHITECTURE.md` to confirm the chosen stack (Node/TypeScript `@google/genai` or Python `google-genai`) and required modalities.
   - Verify `.env.example` documents `GEMINI_API_KEY` (and optional `GEMINI_MODEL`), and ensure `.env.local` is never committed or read into client bundles.

2. **Define Strict Input & Output Schemas**
   - Create runtime validation schemas (e.g., Zod in TS or Pydantic in Python) before calling the model.
   - When structured JSON is required, pass `responseMimeType: "application/json"` and `responseSchema` (or equivalent SDK structured-output config), then validate the parsed response with the runtime schema.

3. **Implement Modular Service + Timeout + Fallback**
   - Isolate Gemini client logic in a server-only module (never expose `GEMINI_API_KEY` in browser code).
   - Wrap every Gemini call in an explicit timeout (`8–12s` for text/JSON, up to `20s` for multimodal vision/audio) using `AbortController` or SDK request options.
   - Support the required capability cleanly:
     - **Structured JSON:** Validate output and return typed result + `isFallback: false`.
     - **Streaming:** Stream chunks over SSE / ReadableStream with clean abort handling.
     - **Multimodal (Vision/Audio):** Validate MIME type and file size before encoding/uploading.
   - On timeout, network error, rate limit, schema validation failure, or active Demo Mode, return a schema-identical realistic fixture from `src/mocks/` with `isFallback: true`.

4. **Verify & Sync**
   - Test both the live Gemini path (if `GEMINI_API_KEY` is configured) and the forced-timeout/offline fallback path.
   - Run `graphify update .` and log the prompt/schema design in `docs/PROMPT_LOG.md`.
