# Requirements: Opportunity Discovery

### R1 Browse and search
1. Visitors and users SHALL browse active opportunities and search by keyword across title, provider and descriptions.
2. Expired, draft and archived opportunities SHALL NOT appear in default results or recommendations.

### R2 Filters
The list SHALL filter by: category, eligible country, citizenship, education level, academic discipline, funding type, fully funded, application deadline window, age, minimum experience, remote or in-person, verification status.
1. WHEN a country filter is set THEN results SHALL include opportunities whose eligible list contains the country or `ALL`, and SHALL exclude those that list the country as excluded or that state a list without it. Opportunities with no stated list SHALL be shown as "country not stated" only when the user opts in.

### R3 Sort
Sort by relevance (match score when signed in, otherwise recency), deadline (soonest first, no-deadline last), and recently added.

### R4 Detail page
1. Each opportunity SHALL have a page at `/opportunities/[slug]` showing all fields in the data model, verification status, last verified date, official source and application links.
2. Unstated fields SHALL display "Not stated" rather than being hidden.
3. WHEN signed in THEN the page SHALL show the match result and a report-incorrect-information action.

### R5 Input safety
Query parameters SHALL be parsed and validated with Zod; invalid values SHALL be ignored with a safe default.
