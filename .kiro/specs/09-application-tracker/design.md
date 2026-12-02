# Design: Application Tracker and Dashboard

- Remove the redundant `SavedOpportunity` vs `Application(status=SAVED)` overlap: keep `SavedOpportunity` for bookmarks and `Application` for tracked work. Saving does not create an application; "Start application" does.
- Server actions in `lib/services/applications.ts`: `toggleSave`, `startApplication`, `updateStatus`, `saveNotes`, `updateChecklist`. Each takes `userId` from the session and scopes every query by it.
- Status transitions are free-form (users correct mistakes); `submittedAt` is set when status first becomes Applied, editable.
- `lib/services/radar.ts`: `getRadar(userId, now)` returns `{ newMatches, deadlinesSoon, needsAttention, newFullyFunded }` as counts plus the underlying items. Uses `calculateMatch` and `recommendable`.
- Add `UserProfile.lastSeenAt`; update when the dashboard loads.
- Fix: the save control on the detail page is a client component calling a server action; the draft posts to a nonexistent route.
- Pages: `/dashboard`, `/applications`, `/applications/[id]`, `/saved`.
