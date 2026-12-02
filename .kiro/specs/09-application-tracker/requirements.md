# Requirements: Application Tracker and Dashboard

### R1 Saving
Signed-in users SHALL save and unsave opportunities. Free plan limit is configurable through entitlements (default 25).

### R2 Applications
1. Users SHALL start an application from a saved or viewed opportunity.
2. Status SHALL be one of: Saved, Preparing, Ready to Apply, Applied, Interview, Shortlisted, Accepted, Rejected, Withdrawn.
3. Users SHALL record notes, submission date and outcome date.
4. A user SHALL only read or change their own applications.

### R3 Checklist and progress
1. Starting an application SHALL seed a checklist from the opportunity's stated application requirements. Users MAY add, edit, check and remove items.
2. Progress SHALL be checked items divided by total items.

### R4 Deadlines
Deadline displays SHALL use the viewer's time zone. Expired opportunities with unsubmitted applications SHALL be flagged.

### R5 Dashboard and Radar
1. Dashboard SHALL show recommended opportunities, new matches, upcoming deadlines, saved items, active applications, recently viewed and next actions.
2. Every number SHALL be computed from database records. WHEN a count is zero THEN the message SHALL be omitted or say so plainly.
3. Radar items: new matches since last visit; deadlines within 14 days; applications needing attention (Preparing or Ready with deadline within 14 days, or past deadline unsubmitted); new fully funded matches since last visit.
4. "New since last visit" SHALL use a stored `lastSeenAt` on the user's profile.

### R6 Documents
Document upload is out of scope for the MVP unless time remains; if built, it SHALL follow `.kiro/steering/security.md`.
