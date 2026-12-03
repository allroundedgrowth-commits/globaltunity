# Custom agents

Kiro custom agents in `.kiro/agents/` (Markdown with front matter: `name`, `description`, `tools`; the body is the system prompt). Each lists scope, the steering and specs it must follow, and what it must not touch. In Kiro Web, ask the main agent to "use the qa-security agent to review …"; in Kiro CLI, `/agent swap qa-security`. This file lives outside `.kiro/agents/` so it is not read as an agent.

| File | Owns |
|---|---|
| `frontend.md` | `src/app`, `src/components`, design system, accessibility |
| `backend-data.md` | `src/lib/services`, `src/lib/db`, `prisma/`, `src/lib/ingest` |
| `intelligence.md` | `src/lib/eligibility`, `src/lib/matching`, `src/lib/ai` |
| `qa-security.md` | tests, CI, security review, data integrity checks |

Rules for all agents: read `.kiro/steering/*` first; work from the task list in the relevant `.kiro/specs/*/tasks.md`; tick tasks only when the behaviour has been run and checked; never mark data `VERIFIED`.
