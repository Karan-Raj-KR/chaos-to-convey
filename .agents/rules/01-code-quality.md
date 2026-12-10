---
trigger: always_on
description: Enforce strict typing, modular boundaries, clean error handling, and zero hardcoded secrets.
---

# Code Quality & Security Rules

1. **Strict Typing Everywhere**
   - Enable strict type-checking (`strict: true` in `tsconfig.json` or strict type hints + Pydantic/dataclass schemas in Python).
   - Never use `any`, untyped `object`, or silent type assertions (`as unknown as T`) to paper over mismatches.
   - Validate all external API responses (especially LLM JSON outputs) at runtime with a schema validator (e.g., Zod) before passing data into UI components.

2. **Clean Module & Error Boundaries**
   - Keep UI components thin; isolate business logic, API clients, and mock/fallback providers in dedicated modules under `src/`.
   - Wrap interactive UI subtrees and route views in explicit error boundaries with actionable recovery states (Retry / Use Offline Demo Data), never blank screens.
   - Never swallow errors silently (`catch {}`); log structured context and surface a clean user-facing state.

3. **Zero Hardcoded Keys or Secrets**
   - Never hardcode API keys, tokens, project IDs, or private endpoints in source files, tests, or client bundles.
   - Store all local secrets in `.env.local` (gitignored) and document every required variable name in `.env.example` with safe placeholder values.
   - Server-only secrets (e.g., `GEMINI_API_KEY`) must only be accessed on the server/API route layer—never exposed to browser client code (`NEXT_PUBLIC_*` / `VITE_*`).
