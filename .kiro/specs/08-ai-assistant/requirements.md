# Requirements: AI Assistant

### R1 Capabilities
The assistant SHALL answer questions about eligibility, match reasons, documents, application preparation, funding, eligible countries, priorities and improvement, for a specific opportunity or across the user's matches.

### R2 Grounding
1. The prompt SHALL contain only the opportunity record, the computed match result, and a minimal profile subset (no name, email or date of birth).
2. The assistant SHALL NOT invent requirements, amounts, dates or eligibility. WHEN data is missing it SHALL say so and point to the official source.
3. Eligibility statements SHALL quote the engine result. The model SHALL NOT override it.

### R3 Provenance labels
Every answer SHALL separate "From official record" content from "Suggestions (AI-generated)". The UI SHALL display the opportunity's verification status next to the answer.

### R4 Availability
WHEN no API key is configured or the provider fails THEN the assistant SHALL answer from structured data with a rule-based fallback and indicate that AI is unavailable.

### R5 Safety and limits
1. The endpoint SHALL require authentication, validate input with Zod, cap message length and history, and be rate limited.
2. Output SHALL be rendered as text through a safe markdown renderer. No raw HTML.
3. Conversation history SHALL be limited to the current session unless the user opts in to storage.
