// ─── Globetunity Core Types ───────────────────────────────────────────────────

// User Roles
export type UserRole = 'USER' | 'ADMIN' | 'SUPER_ADMIN'

// Education Levels (ordered for comparison)
export type EducationLevel =
  | 'SECONDARY'
  | 'UNDERGRADUATE'
  | 'POSTGRADUATE'
  | 'PHD'
  | 'POSTDOC'
  | 'PROFESSIONAL'
  | 'OTHER'

export const EDUCATION_LEVEL_ORDER: EducationLevel[] = [
  'SECONDARY',
  'UNDERGRADUATE',
  'POSTGRADUATE',
  'PHD',
  'POSTDOC',
  'PROFESSIONAL',
  'OTHER',
]

export const EDUCATION_LEVEL_LABELS: Record<EducationLevel, string> = {
  SECONDARY: 'Secondary School',
  UNDERGRADUATE: 'Undergraduate',
  POSTGRADUATE: 'Postgraduate (Masters)',
  PHD: 'PhD / Doctorate',
  POSTDOC: 'Postdoctoral',
  PROFESSIONAL: 'Professional',
  OTHER: 'Other',
}

// Employment Status
export type EmploymentStatus =
  | 'STUDENT'
  | 'UNEMPLOYED'
  | 'EMPLOYED_PART_TIME'
  | 'EMPLOYED_FULL_TIME'
  | 'SELF_EMPLOYED'
  | 'FREELANCE'
  | 'RESEARCHER'
  | 'OTHER'

// Funding Types
export type FundingType =
  | 'FULLY_FUNDED'
  | 'PARTIAL_FUNDING'
  | 'STIPEND'
  | 'PRIZE'
  | 'GRANT'
  | 'NO_FUNDING'
  | 'UNKNOWN'

export const FUNDING_TYPE_LABELS: Record<FundingType, string> = {
  FULLY_FUNDED: 'Fully Funded',
  PARTIAL_FUNDING: 'Partial Funding',
  STIPEND: 'Stipend',
  PRIZE: 'Prize / Award',
  GRANT: 'Grant',
  NO_FUNDING: 'No Funding',
  UNKNOWN: 'Funding TBC',
}

// Verification Status
export type VerificationStatus =
  | 'VERIFIED'
  | 'PENDING'
  | 'UNVERIFIED'
  | 'EXPIRED'
  | 'ARCHIVED'

// Application round status for recurring programmes
export type ApplicationCycle = 'OPEN' | 'CLOSED' | 'ROLLING' | 'UNKNOWN'

export const APPLICATION_CYCLE_LABELS: Record<ApplicationCycle, string> = {
  OPEN: 'Applications open',
  CLOSED: 'Closed for this round',
  ROLLING: 'Rolling applications',
  UNKNOWN: 'Round status not confirmed',
}

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  VERIFIED: 'Verified',
  PENDING: 'Checked, awaiting review',
  UNVERIFIED: 'Not verified',
  EXPIRED: 'Expired',
  ARCHIVED: 'Archived',
}

// Opportunity Status
export type OpportunityStatus = 'DRAFT' | 'ACTIVE' | 'EXPIRED' | 'ARCHIVED'

// Application Status
export type ApplicationStatus =
  | 'SAVED'
  | 'PREPARING'
  | 'READY_TO_APPLY'
  | 'APPLIED'
  | 'INTERVIEW'
  | 'SHORTLISTED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN'

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  SAVED: 'Saved',
  PREPARING: 'Preparing',
  READY_TO_APPLY: 'Ready to Apply',
  APPLIED: 'Applied',
  INTERVIEW: 'Interview',
  SHORTLISTED: 'Shortlisted',
  ACCEPTED: 'Accepted',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
}

export const APPLICATION_STATUS_COLORS: Record<ApplicationStatus, string> = {
  SAVED: 'bg-surface-100 text-surface-700',
  PREPARING: 'bg-warning-50 text-warning-600',
  READY_TO_APPLY: 'bg-brand-50 text-brand-700',
  APPLIED: 'bg-brand-100 text-brand-700',
  INTERVIEW: 'bg-accent-50 text-accent-700',
  SHORTLISTED: 'bg-accent-100 text-accent-700',
  ACCEPTED: 'bg-success-50 text-success-700',
  REJECTED: 'bg-danger-50 text-danger-600',
  WITHDRAWN: 'bg-surface-100 text-surface-600',
}

// ─── Matching Engine Types ─────────────────────────────────────────────────────

export type MatchCategory =
  | 'ELIGIBLE'
  | 'STRONG_MATCH'
  | 'POTENTIAL_MATCH'
  | 'ELIGIBILITY_UNKNOWN'
  | 'NOT_ELIGIBLE'

export const MATCH_CATEGORY_LABELS: Record<MatchCategory, string> = {
  ELIGIBLE: 'Eligible',
  STRONG_MATCH: 'Strong Match',
  POTENTIAL_MATCH: 'Potential Match',
  ELIGIBILITY_UNKNOWN: 'Eligibility Unknown',
  NOT_ELIGIBLE: 'Not Eligible',
}

export const MATCH_CATEGORY_COLORS: Record<MatchCategory, string> = {
  ELIGIBLE: 'text-success-600 bg-success-50',
  STRONG_MATCH: 'text-brand-700 bg-brand-50',
  POTENTIAL_MATCH: 'text-warning-600 bg-warning-50',
  ELIGIBILITY_UNKNOWN: 'text-surface-600 bg-surface-100',
  NOT_ELIGIBLE: 'text-danger-600 bg-danger-50',
}

export interface MatchFactor {
  criterion: string
  status: 'PASS' | 'FAIL' | 'UNKNOWN' | 'PARTIAL'
  message: string
  isMandatory: boolean
  weight: number
}

export interface MatchResult {
  score: number          // 0–100
  category: MatchCategory
  factors: MatchFactor[]
  whyMatch: string[]
  needsConfirmation: string[]
  whyNotQualify: string[]
  calculatedAt: string
}

// ─── Opportunity (enriched client type) ──────────────────────────────────────

export interface OpportunityWithCategory {
  id: string
  slug: string
  title: string
  providerName: string
  providerUrl: string | null
  categoryId: string
  category: {
    id: string
    slug: string
    name: string
    icon: string | null
    color: string | null
  }
  shortDescription: string
  fullDescription: string
  benefits: string | null
  fundingType: FundingType
  fundingAmount: number | null
  fundingCurrency: string | null
  fundingDetails: string | null
  eligibleCountries: string[] | null
  eligibleCitizenship: string[] | null
  excludedCountries: string[] | null
  excludedCitizenship: string[] | null
  countryMatch: 'ALL_LISTED' | 'ANY_LISTED'
  minEducationLevel: EducationLevel | null
  maxEducationLevel: EducationLevel | null
  requiredFields: string[] | null
  gpaRequirement: number | null
  minAge: number | null
  maxAge: number | null
  minExperience: number | null
  requiredSkills: string[] | null
  otherRequirements: string | null
  applicationRequirements: string | null
  officialUrl: string | null
  applicationUrl: string
  openingDate: Date | null
  closingDate: Date | null
  timeZone: string | null
  applicationCycle: ApplicationCycle
  eligibilityNotes: string | null
  verificationStatus: VerificationStatus
  lastVerifiedAt: Date | null
  sourceUrl: string | null
  sourceOrg: string | null
  sourceCheckedAt: Date | null
  sourceNotes: string | null
  isInPerson: boolean
  status: OpportunityStatus
  isFullyFunded: boolean
  isRemote: boolean
  isFeatured: boolean
  viewCount: number
  createdAt: Date
  updatedAt: Date
  match?: MatchResult
  isSaved?: boolean
}

// ─── User Profile (client type) ───────────────────────────────────────────────

export interface UserProfileData {
  id: string
  userId: string
  countryOfResidence: string | null
  countryOfCitizenship: string | null
  dateOfBirth: Date | null
  preferredLanguage: string | null
  timeZone: string | null
  displayCurrency: string | null
  lastSeenAt: Date | null
  educationLevel: EducationLevel | null
  institution: string | null
  degree: string | null
  fieldOfStudy: string | null
  graduationYear: number | null
  gpa: number | null
  gpaScale: number | null
  researchInterests: string[]
  employmentStatus: EmploymentStatus | null
  yearsOfExperience: number | null
  skills: string[]
  careerInterests: string[]
  previousAchievements: string | null
  isFounder: boolean
  startupStage: string | null
  businessSector: string | null
  projectInterests: string[]
  preferredCategories: string[]
  preferredCountries: string[]
  wantFullyFunded: boolean
  wantPartialFunding: boolean
  wantRemote: boolean
  wantInPerson: boolean
  wantLocal: boolean
  wantInternational: boolean
  onboardingComplete: boolean
  onboardingStep: number
}

// ─── Application (client type) ────────────────────────────────────────────────

export interface ChecklistItem {
  id: string
  label: string
  completed: boolean
  dueDate?: string | null
}

export interface ApplicationWithOpportunity {
  id: string
  userId: string
  opportunityId: string
  status: ApplicationStatus
  startedAt: Date
  submittedAt: Date | null
  decisionAt: Date | null
  deadline: Date | null
  notes: string | null
  checklist: ChecklistItem[]
  opportunity: OpportunityWithCategory
}

// ─── Dashboard Stats ───────────────────────────────────────────────────────────

export interface DashboardStats {
  newMatches: number
  upcomingDeadlines: number
  activeApplications: number
  savedCount: number
  newFullyFunded: number
}
