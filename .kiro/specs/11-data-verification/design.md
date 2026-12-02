# Design: Data Verification and Trust

- `VerificationBadge` component maps status to label, style and tooltip; used on cards, pages and the assistant.
- `lib/services/verification.ts`: `verify(oppId, adminId, sourceUrl)`, `invalidate(oppId, reason)`, `markExpired(now)`, `findDuplicates()`.
- Staleness: records verified more than 90 days ago show "Re-check recommended" and appear in the admin quality view.
- Report flow: `POST` server action creates `OpportunityReport(status=OPEN)`; admin resolves with note; reporter is not notified in the MVP.
- Source adapters: `JsonFileSource` now; `RssSource` and `ApiSource` are interface stubs documented only, so nothing unauthorized is built.
- Expiry also triggered lazily: queries filter by `closingDate`, so an unrun job never shows expired items as active.
