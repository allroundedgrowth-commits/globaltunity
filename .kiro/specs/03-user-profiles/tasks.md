# Tasks: User Profiles and Onboarding

- [x] 1. Add `gpaScale`, `timeZone`, `locale`, `displayCurrency` to `UserProfile`. _R1_ — locale field not added
- [ ] 2. Adopt `i18n-iso-countries`; build searchable `CountrySelect`. _R3_ — partial: dataset adopted; select is grouped by region with type-ahead, not a search box
- [x] 3. Zod `profileSchema` and per-step picks. _R5_
- [x] 4. `profile` service with `saveStep` and `completeness`. _R2, R4_
- [x] 5. Onboarding pages with progress and skip. _R2_
- [x] 6. `/profile` edit page. _R4.1_
- [ ] 7. Account deletion with password check. _R4.3_ — not started
- [ ] 8. Tests: any country accepted, invalid code rejected, skip keeps data, DOB not in AI payload. _R2-R5_ — partial: any-country and skip covered by e2e; DOB-not-in-AI belongs to spec 08
