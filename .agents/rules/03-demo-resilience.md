---
trigger: always_on
description: Enforce API timeouts, deterministic offline fallbacks, and a hidden stage Demo Mode toggle for zero-crash live pitching.
---

# Demo Resilience & Stage Mode Rules

Assume college Wi-Fi will drop, an API rate limit will hit, or latency will spike right when you step up to pitch. Build resilience into every vertical slice from Hour 1.

1. **Strict API Timeouts**
   - Every external HTTP / Gemini API call MUST have an explicit timeout (default `8–12s` for interactive actions, `20s` max for heavy multimodal calls) via `AbortController` or SDK timeout config.
   - Never allow a hung request to lock the UI in an infinite loading state; always restore controls cleanly on abort or failure.

2. **Graceful Deterministic Fallbacks**
   - Pair every AI endpoint or service module with a realistic, schema-identical fallback payload stored locally (e.g., `src/mocks/` or `src/lib/fallbacks/`).
   - On network failure, timeout, or invalid model JSON, automatically fall back to the realistic fixture and surface a subtle, non-alarming indicator (e.g., *"Offline / Cached Preview"* badge) rather than an error modal or crash.

3. **Hidden Stage Demo Mode Toggle**
   - Include a discreet Demo Mode toggle (e.g., URL query `?demo=1`, keyboard shortcut like `Cmd/Ctrl+Shift+D`, or a subtle triple-click / footer badge) that is **invisible to casual inspection** during normal use.
   - When Demo Mode is active:
     - Auto-fill rich, domain-authentic sample inputs (1-click scenario presets).
     - Route AI calls through instant or realistically-paced simulated streaming responses backed by curated high-impact outputs so a 90-second stage demo hits every beat deterministically.
