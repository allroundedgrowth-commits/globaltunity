# Design: paid funder application campaigns

## Commercial model

A verified funder pays a one-time Paystack fee to run application intake for one reviewed opportunity. This is B2B workflow software, not a listing fee. The configured price may be KES or USD. Applicant access is free.

## Data model

- `ApplicationCampaign`: organisation/opportunity tenancy, immutable question JSON after payment, dates, consent version, lifecycle.
- `CampaignPurchase`: one checkout attempt with immutable expected amount/currency/reference. A paid attempt activates the campaign once.
- `CampaignSubmission`: applicant-owned answers, consent, eligibility snapshot, official campaign decision, withdrawal and purge timestamps.

Relations use restrictive deletion for organisation/opportunity financial integrity. User deletion cascades the user's submission and nulls purchaser/creator attribution.

## Services and trust boundaries

`src/lib/services/campaigns.ts` owns all campaign reads and writes. Owner methods always resolve `(campaign -> organisation membership OWNER)` from the database. Applicant methods always scope submissions to the authenticated user. The public active-campaign lookup returns campaign metadata but no applicant data.

Questions are a Zod-validated JSON array. The server validates submitted answers against the stored question version. Screening calls `evaluateEligibility()` and stores only verdicts/messages, never raw profile fields.

## Payment

The existing Paystack secret is shared, but applicant Pro and funder campaigns remain separate products. Campaign checkout is a one-time transaction with no plan code. The fee uses:

- `PAYSTACK_CAMPAIGN_AMOUNT_MINOR`
- `PAYSTACK_CAMPAIGN_CURRENCY`

Checkout metadata is only a routing hint. Completion re-reads the transaction and compares it with the stored purchase. The webhook dispatches campaign charge events before applicant Pro handling.

## Routes

- `/organizations/[slug]/campaigns/new`: owner campaign setup.
- `/organizations/[slug]/campaigns/[id]`: owner campaign, payment state and applicants.
- `/organizations/campaigns/callback`: verified Paystack callback.
- `/opportunities/[slug]/apply`: applicant form for an active campaign.
- `/campaign-applications/[id]`: applicant receipt/status/withdrawal.
- `/api/organizations/campaigns/[id]/export`: owner-only CSV.

## Security and privacy

No custom files, arbitrary HTML, executable rules or AI screening. Question count and answer lengths are bounded. CSV is formula-neutralised. Decisions and access-changing events are audited with IDs/statuses only. Campaign code never writes `Opportunity.isFeatured`, match inputs, search fields or verification fields.
