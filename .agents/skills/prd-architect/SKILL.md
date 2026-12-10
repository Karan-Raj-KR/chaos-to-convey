---
name: prd-architect
description: >-
  Use this skill when the user pastes a hackathon problem statement or asks to
  scope the MVP. Asks 5 rapid scoping questions first, then populates docs/PRD.md,
  docs/ARCHITECTURE.md, and docs/TASKS.md before any application code is written.
---

# PRD Architect

Rapidly turn a fresh PromptWars problem statement into a locked spec (`docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/TASKS.md`) so building in `src/` starts with zero ambiguity.

## Steps

1. **Read Current Templates**
   - Check `graphify-out/` if present, then read [PRD.md](../../../docs/PRD.md), [ARCHITECTURE.md](../../../docs/ARCHITECTURE.md), and [TASKS.md](../../../docs/TASKS.md).

2. **Ask Exactly 5 Quick Scoping Questions**
   - Do NOT write code or populate the docs yet. Ask the user 5 concise, high-leverage questions (using `ask_question` or numbered bullets) covering:
     1. **Target Stack & Deploy Target** (e.g., Next.js on Vercel vs. React + FastAPI on Cloud Run).
     2. **Signature "Wow" Moment** (what single 10-second interaction should judges remember?).
     3. **Gemini Modality Needed** (structured JSON, streaming text, vision/image, or audio).
     4. **Primary Stage Input** (1-click preset, file upload, live mic/camera, or URL/text).
     5. **Ruthless Cut** (what obvious feature are we intentionally leaving out for the 3-hour MVP?).

3. **Populate the Three Core Docs**
   - Once the user answers, fill out:
     - `docs/PRD.md` — Problem, Target User, Main Wow Feature, 3-Hour MVP Scope, and Cuts.
     - `docs/ARCHITECTURE.md` — Tech stack, valid Mermaid diagrams (`flowchart TD`, `sequenceDiagram`, `erDiagram`) for system flow, Gemini integration + timeout fallback, and data schema.
     - `docs/TASKS.md` — Concrete Hour 1, Hour 2, and Hour 3 checkboxes tailored to the chosen stack.

4. **Log & Gate Check**
   - Append the scoping prompt/decision entry to `docs/PROMPT_LOG.md`.
   - Confirm to the user that `PRD.md` and `ARCHITECTURE.md` are locked and Hour 1 coding can begin.
