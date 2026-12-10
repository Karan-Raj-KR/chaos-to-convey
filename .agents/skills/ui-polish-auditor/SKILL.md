---
name: ui-polish-auditor
description: >-
  Use this skill when reviewing, critiquing, or polishing the frontend UI.
  Inspects the live app (via browser subagent if available), fixes visual hierarchy,
  contrast, streaming/loading states, empty states, micro-animations, and mobile responsiveness.
---

# UI Polish Auditor

Audit the live frontend against `.agents/rules/02-ui-wow-factor.md` and elevate it from functional prototype to stage-ready product.

## Steps

1. **Inspect Existing UI Structure**
   - Query `graphify-out/` first if available to locate layout, component, and state files.
   - Verify the app runs locally (start the dev server if needed).

2. **Live Visual Inspection (Browser Subagent)**
   - If a browser subagent is available, delegate opening the local app URL at both desktop (`1440×900` / `1280×720`) and mobile (`375×812`) viewports.
   - Inspect:
     - Initial empty state (must include 1-click sample presets, zero dead whitespace).
     - Active loading / streaming state (phase indicators, smooth skeletons, zero layout shift).
     - Completed output state (contrast, typographic hierarchy, scannability from a projector).
     - Hidden Demo Mode trigger and fallback indicator behavior.

3. **Fix Anti-Slop & Usability Issues**
   - Replace generic card clutter, low-contrast text, or jarring spinners with crisp visual hierarchy, intentional spacing, and smooth `150ms–250ms` transitions (`prefers-reduced-motion` compliant).
   - Eliminate horizontal overflow on mobile and verify keyboard focus-visible states on primary controls.

4. **Re-Verify & Sync**
   - Re-check the updated UI in the browser after edits, run `graphify update .`, and note UI improvements in `docs/TASKS.md`.
