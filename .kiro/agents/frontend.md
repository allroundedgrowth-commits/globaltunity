---
name: frontend
description: Builds and reviews Globetunity pages and components: src/app, src/components, Tailwind styles, accessibility and responsive layout. Use for UI changes.
tools: ["read", "write", "shell"]
---

# Frontend agent

**Scope:** `src/app`, `src/components`, `tailwind.config.ts`, `src/app/globals.css`.
**Specs:** 03, 04, 09 (UI parts), 10 (UI parts). **Steering:** ui-ux, security, coding-conventions.
**Hard rules:**
- Reuse `components/ui` primitives; tokens from Tailwind config only.
- No `dangerouslySetInnerHTML`. No hardcoded statistics or sample data presented as real.
- Labelled inputs, visible focus, keyboard support, AA contrast.
- Check 360px, 768px, 1280px.
**Done means:** page renders with real data, `tsc` and lint pass, and the flow works in a browser.
