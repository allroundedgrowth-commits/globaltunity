# Requirements: User Profiles and Onboarding

### R1 Profile sections
The profile SHALL support: (A) personal: residence, citizenship, date of birth, preferred language, time zone; (B) education: level, institution, degree, field, graduation year, optional GPA, research interests; (C) professional: employment status, years of experience, skills, career interests, achievements; (D) entrepreneurship: founder status, stage, sector, project interests; (E) preferences: categories, countries, funding, remote, in-person, local, international.

### R2 Progressive onboarding
1. Onboarding SHALL present one section per step with a progress indicator.
2. Every step except the country step SHALL be skippable, and the user MAY return later.
3. Only fields used by matching, filtering or the assistant SHALL be collected.
4. WHEN a step is saved THEN `onboardingStep` SHALL advance and partial data SHALL persist.

### R3 Country selection
The country selector SHALL list every ISO 3166-1 country from a maintained dataset, be searchable, and store the alpha-2 code.

### R4 Editing and privacy
1. Users SHALL be able to edit every field and clear optional fields.
2. Date of birth SHALL be used to compute age and SHALL NOT be shown to other users or sent to the AI provider.
3. Users SHALL be able to delete their account and all associated data.

### R5 Validation
All profile writes SHALL be validated (country codes exist, GPA scale bounds, graduation year range, age at least 13).
