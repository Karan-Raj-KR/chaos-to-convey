---
name: context-sync
description: >-
  Use this skill after completing a milestone, sprint block, or major prompt
  session. Updates docs/PROMPT_LOG.md and docs/TASKS.md and triggers or reminds
  to refresh the graphify knowledge graph so project context never drifts.
---

# Context Sync

Keep engineering logs, task progress, and the knowledge graph synchronized throughout the 3-hour build.

## Steps

1. **Update `docs/TASKS.md`**
   - Review recent changes (`git status` / `git diff --stat` if git is initialized, or modified files).
   - Mark completed items `[x]` across Hour 1, Hour 2, and Hour 3, and note any newly discovered blockers or cuts.

2. **Update `docs/PROMPT_LOG.md`**
   - Append a concise row to the markdown table for the latest work block:
     - **Timestamp:** Current local time (`YYYY-MM-DD HH:MM`).
     - **Phase:** `Setup` | `Hour 1` | `Hour 2` | `Hour 3`.
     - **Prompt Strategy:** Key constraints, schema rules, or architectural framing used.
     - **Outcome:** Concrete files/features delivered or pivot taken.

3. **Refresh Graphify Knowledge Graph**
   - Run `graphify update .` (if `graphify-out/` exists and code files were added/modified) or remind the user to run `/graphify --update` when source files exist in `src/`.
   - Confirm `docs/PRD.md` and `docs/ARCHITECTURE.md` still match the actual implementation; flag any drift immediately.
