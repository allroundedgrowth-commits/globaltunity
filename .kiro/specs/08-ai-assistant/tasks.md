# Tasks: AI Assistant

- [x] 1. `AiProvider` interface, OpenAI and Null implementations. _R4_ — OpenAI provider never exercised with a real key here; tested with injected fakes
- [x] 2. Context builder with profile minimisation; test that name, email, DOB never appear. _R2_
- [x] 3. Prompt with provenance sections. _R2, R3_
- [x] 4. Rule-based fallback by intent. _R4_
- [x] 5. `/api/assistant` route with auth, Zod, rate limit, DB-sourced opportunity. _R5_
- [x] 6. Chat UI with safe markdown, provenance badges, suggested questions. _R3, R5_
- [x] 7. Tests: provider failure falls back; oversize input rejected; unauthenticated 401. _R4, R5_
