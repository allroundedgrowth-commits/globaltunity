# Data sources

Every opportunity enters through `OpportunitySource` (`src/lib/ingest/types.ts`) and the validated importer (`src/lib/ingest/import.ts`). Admin forms use the same validation schema.

## Rules enforced in code

- Imports can only create `UNVERIFIED` or `PENDING` records. `VERIFIED` is set only by an admin through the verify action, which records who and when.
- A deadline, opening date or funding amount needs `sourceUrl` and `sourceCheckedAt`.
- `PENDING` needs a recorded source.
- Links must be `https://`. Country codes must be ISO 3166-1 alpha-2, or `ALL`.
- Re-importing a programme updates the existing record, matched by title and provider with cycle years ignored. If an admin-verified record changes, it returns to `PENDING`.
- Records sharing an application URL are flagged for admin review and never merged.

## Sources today

| Source | Implementation | Status |
|---|---|---|
| Curated JSON files | `JsonFileSource`, `npm run import -- <file> [--dry-run]` | In use: `data/opportunities/curated.json` |
| Admin form | `/admin/opportunities/new` | In use |
| Bulk paste or tests | `ArraySource` | In use in tests |
| RSS / Atom feeds | `/admin/feeds`, refreshed by the daily job | Built. Items go to a review queue; an admin creates each listing with the normal form |

## Records today

`data/opportunities/curated.json` holds 29 programmes, all checked against official pages on 2–3 December 2026: 24 `PENDING` with a cited source, 5 `UNVERIFIED`. None is `VERIFIED`. Five records carry a closing date (Gates Cambridge, Obama Foundation Leaders: Africa, Swedish Institute, Joint Japan/World Bank, Manaaki New Zealand); the rest leave dates empty because the official page did not state them for the next cycle. Each record's `sourceNotes` says what the page did not state.

## Money

Amounts are stored and shown in the currency the official page states. Non-dollar amounts also get an approximate US dollar figure, e.g. "SEK 12,000 (about $1,160, ECB rate of 2026-12-02)". Rates are the European Central Bank's daily reference rates (`src/lib/money-ecb.ts`), cached for 12 hours. The ECB publishes about 30 currencies. For others (e.g. KES, NGN) and whenever the feed cannot be read, only the stated amount is shown. Converted figures are never stored and never used for eligibility.

## Adding a source

Implement `OpportunitySource` with a `name` and an async iterator of raw records, then pass it to `importOpportunities`. Raw records must match `opportunityInputSchema`.

Only use sources that permit reuse:
- official provider APIs or feeds;
- RSS feeds published for syndication;
- approved data providers under an agreement;
- organisation submissions.

Scraping sites that have not authorised it is out of scope (`.kiro/steering/data-integrity.md`).

Organisations submit listings through the submission queue (`/organizations`). Provider APIs are not built.

**Feeds.** An admin adds a feed with a note saying how reuse is allowed. Feed items carry only a title, a link and a summary, so they are never published directly: "Create listing from this" opens the normal form with those three fields filled in, and the admin completes the rest from the official page. Feed addresses must be public `https://` hosts (no IP addresses or internal names, checked again on every redirect); fetches time out after 10 seconds and stop at 1 MB.

## Checking a record

1. Open the official page.
2. Fill only the fields the page states. Leave everything else empty.
3. Record `sourceUrl`, `sourceCheckedAt` and `sourceNotes`, noting what the page did not say.
4. Set `PENDING`.
5. An admin then verifies it in `/admin`, confirming each field against the same page.
