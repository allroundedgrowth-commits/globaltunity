# Requirements: Operations, archive access, privacy and PWA

## R1 Admin operations
The administrator can add listings through the admin form or reviewed feed items, edit missing facts, verify against an official source, run link checks, and restore expired/archived records for review. Expired/archived records remain searchable in the admin listing table and are excluded from public search.

## R2 Automation
The daily job expires past-deadline records, refreshes authorised feeds, checks listing links and prunes stale analytics. Automation never marks a listing verified and never invents missing facts.

## R3 Cookies
A visible consent prompt explains essential cookies and offers essential-only or all choices. Authentication and locale cookies continue to work; no advertising or analytics cookies are used.

## R4 Europe
The country module exposes explicit geographic Europe, EU and EEA sets separately from the existing broad region grouping. Eligibility remains based on the listing's stated country rules; the utilities must not silently change a listing's eligibility.

## R5 PWA
The app exposes a manifest, install icon and service worker. The worker caches only public shell pages and never caches auth, admin, dashboard, application, account or API responses.
