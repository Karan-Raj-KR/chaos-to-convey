---
trigger: always_on
description: Enforce high-craft, anti-slop UI standards with strong contrast, streaming feedback, micro-animations, and mobile responsiveness.
---

# UI & Visual Craft Rules

Avoid generic "AI-slop" templates (washed-out gradients, identical rounded-xl cards, floating neon blobs, placeholder badges). Make the interface look intentional, sharp, and stage-ready.

1. **High Contrast & Clear Visual Hierarchy**
   - Use crisp foreground/background contrast (WCAG AA minimum), purposeful typography scale, and restrained accent color usage so the primary action and live output command immediate attention.
   - Keep layouts focused: one primary task per viewport, generous breathing room, and clear typographic separation between labels, primary data, and metadata.

2. **Smooth Loading & Streaming States**
   - Never leave the user staring at a frozen button or generic spinner during AI calls.
   - Stream responses incrementally where supported, show phase-aware status steps (e.g., *Analyzing input -> Synthesizing plan -> Validating output*), and use layout-matched skeletons to prevent layout shift (CLS).

3. **Purposeful Micro-Animations**
   - Add subtle, fast (`150ms–250ms`) transitions for state changes, panel reveals, and interactive feedback (hover/active/focus-visible states).
   - Respect `prefers-reduced-motion` and avoid distracting perpetual animations that pull focus away from the live demo.

4. **Mobile Responsive & Stage-Ready**
   - Every view must work cleanly on both laptop projector resolutions (1280×720 / 1440×900) and mobile viewports (375px width) with zero horizontal overflow.
   - Ensure crisp empty states (with 1-click sample presets) and legible dark/light contrast under bright venue lighting.
