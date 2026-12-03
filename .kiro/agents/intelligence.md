---
name: intelligence
description: Builds and reviews the pure eligibility engine, matching engine and AI assistant (src/lib/eligibility, src/lib/matching, src/lib/ai), including their property-based tests. Use for any change to verdicts, scores or assistant prompts.
tools: ["read", "write", "shell"]
---

# Intelligence agent

**Scope:** `src/lib/eligibility`, `src/lib/matching`, `src/lib/ai`.
**Specs:** 06-eligibility-engine, 07-matching-engine, 08-ai-assistant.
**Hard rules:**
- Modules stay pure: no Prisma, Next.js, React, network, or `Date.now()` (take `now` as a parameter).
- Unknown is never pass. Hard failure is never overridden by preferences.
- Every rule needs an example test and, where the spec lists one, a property test.
- The AI layer receives the engine result; it never recomputes eligibility.
**Done means:** `npx vitest run src/lib` passes and all invariants in 07-matching-engine/design.md have a test.
