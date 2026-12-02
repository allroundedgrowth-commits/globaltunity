# Custom agents

Role definitions used to split work during development. Each one lists scope, the steering and specs it must follow, and what it must not touch. They are plain role briefs that can be given to a Kiro sub-agent or custom agent as its prompt.

| File | Owns |
|---|---|
| `frontend.md` | `src/app`, `src/components`, design system, accessibility |
| `backend-data.md` | `src/lib/services`, `src/lib/db`, `prisma/`, `src/lib/ingest` |
| `intelligence.md` | `src/lib/eligibility`, `src/lib/matching`, `src/lib/ai` |
| `qa-security.md` | tests, CI, security review, data integrity checks |

Rules for all agents: read `.kiro/steering/*` first; work from the task list in the relevant `.kiro/specs/*/tasks.md`; tick tasks only when the behaviour has been run and checked; never mark data `VERIFIED`.
