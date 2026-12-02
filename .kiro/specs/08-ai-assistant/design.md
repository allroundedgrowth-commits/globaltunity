# Design: AI Assistant

- `lib/ai/provider.ts`: `interface AiProvider { complete(messages): Promise<string> }`; `OpenAiProvider`, `NullProvider`.
- `lib/ai/context.ts`: `buildContext(opp, match, profileSubset)` returns a labelled text block. Profile subset: country codes, education level, field, skills, experience years, preferences.
- `lib/ai/prompt.ts`: system prompt rules (no invention, quote engine result, two labelled sections, say when unknown).
- `lib/ai/fallback.ts`: structured answers per intent (eligibility, documents, funding, deadline, apply) built from record fields and match result. Intent via keyword table.
- `POST /api/assistant`: `requireUser` -> Zod parse `{question<=500, history<=10, opportunityId?}` -> rate limit -> load opportunity by id from DB (never trust client-supplied opportunity data) -> match -> provider or fallback -> `{answer, source: 'ai'|'fallback'}`.
- Client: `AssistantChat` renders messages with a safe markdown component (no `dangerouslySetInnerHTML`), shows provenance badges and the verification status.
- Model name via env `AI_MODEL`, with a default; the draft hardcodes it.
