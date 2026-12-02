/**
 * Globetunity Seed Data
 *
 * Real programmes listed from memory. NOT yet verified against official sources: all records are UNVERIFIED with no deadlines until checked.
 * Data reflects publicly available programme information.
 * Always verify deadlines and requirements at official sources.
 */

import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌍 Seeding Globetunity database...')

  // ── Categories ──────────────────────────────────────────────────────────────
  const categories = await Promise.all([
    upsertCategory({ slug: 'scholarships', name: 'Scholarships', icon: '🎓', color: '#6366f1', sortOrder: 1 }),
    upsertCategory({ slug: 'fellowships', name: 'Fellowships', icon: '🤝', color: '#8b5cf6', sortOrder: 2 }),
    upsertCategory({ slug: 'research-grants', name: 'Research Grants', icon: '🔬', color: '#06b6d4', sortOrder: 3 }),
    upsertCategory({ slug: 'internships', name: 'Internships', icon: '💼', color: '#10b981', sortOrder: 4 }),
    upsertCategory({ slug: 'graduate-programmes', name: 'Graduate Programmes', icon: '📚', color: '#f59e0b', sortOrder: 5 }),
    upsertCategory({ slug: 'competitions', name: 'Competitions', icon: '🏆', color: '#ef4444', sortOrder: 6 }),
    upsertCategory({ slug: 'hackathons', name: 'Hackathons', icon: '💻', color: '#ec4899', sortOrder: 7 }),
    upsertCategory({ slug: 'accelerators', name: 'Startup Accelerators', icon: '🚀', color: '#f97316', sortOrder: 8 }),
    upsertCategory({ slug: 'exchange-programmes', name: 'Exchange Programmes', icon: '✈️', color: '#14b8a6', sortOrder: 9 }),
    upsertCategory({ slug: 'leadership-programmes', name: 'Leadership Programmes', icon: '⭐', color: '#a855f7', sortOrder: 10 }),
    upsertCategory({ slug: 'training-programmes', name: 'Training Programmes', icon: '📖', color: '#64748b', sortOrder: 11 }),
    upsertCategory({ slug: 'entrepreneurship-grants', name: 'Entrepreneurship Grants', icon: '💡', color: '#d946ef', sortOrder: 12 }),
    upsertCategory({ slug: 'awards', name: 'Awards & Prizes', icon: '🥇', color: '#eab308', sortOrder: 13 }),
    upsertCategory({ slug: 'conferences', name: 'Conferences & Funded Travel', icon: '🎤', color: '#3b82f6', sortOrder: 14 }),
    upsertCategory({ slug: 'volunteer', name: 'Volunteer Programmes', icon: '❤️', color: '#ef4444', sortOrder: 15 }),
    upsertCategory({ slug: 'incubators', name: 'Startup Incubators', icon: '🌱', color: '#22c55e', sortOrder: 16 }),
    upsertCategory({ slug: 'education-grants', name: 'Education Grants', icon: '📝', color: '#6366f1', sortOrder: 17 }),
    upsertCategory({ slug: 'professional-development', name: 'Professional Development', icon: '📈', color: '#0ea5e9', sortOrder: 18 }),
  ])

  const catMap = Object.fromEntries(categories.map((c: any) => [c.slug, c.id]))

  // ── Opportunities ───────────────────────────────────────────────────────────

  const opportunities = [
    // ─ Scholarships
    {
      slug: 'gates-cambridge-scholarship-2025',
      title: 'Gates Cambridge Scholarship',
      providerName: 'Gates Cambridge Trust / University of Cambridge',
      providerUrl: 'https://www.gatescambridge.org',
      categorySlug: 'scholarships',
      shortDescription: 'Full-cost scholarships for outstanding postgraduate students from outside the UK to study at the University of Cambridge.',
      fullDescription: `The Gates Cambridge Scholarship programme awards scholarships to outstanding applicants from countries outside the United Kingdom to pursue a full-time postgraduate degree at the University of Cambridge.

The scholarship covers the full cost of studying at Cambridge, including University and College fees, a maintenance allowance, and return airfare.

Gates Cambridge Scholars are selected on the basis of academic excellence, leadership potential, commitment to improving the lives of others, and fit with the University of Cambridge.`,
      benefits: 'University and College fees; maintenance allowance (~£18,000/year); return airfare; additional grants for academic development, family and fieldwork',
      fundingType: 'FULLY_FUNDED',
      fundingCurrency: 'GBP',
      fundingDetails: 'Full cost of study including fees, maintenance, and travel',
      eligibleCountries: JSON.stringify(['ALL']),
      eligibleCitizenship: JSON.stringify([]),
      excludedCountries: JSON.stringify(['GB']),
      minEducationLevel: 'UNDERGRADUATE',
      requiredFields: JSON.stringify([]),
      applicationRequirements: 'Academic transcripts, research proposal, two references, personal statement, proof of English language proficiency',
      officialUrl: 'https://www.gatescambridge.org',
      applicationUrl: 'https://www.gatescambridge.org/apply',
      closingDate: null,
      timeZone: 'Europe/London',
      verificationStatus: 'UNVERIFIED',
      sourceUrl: 'https://www.gatescambridge.org/apply/entry-requirements/',
      sourceOrg: 'Gates Cambridge Trust',
      isFullyFunded: true,
      isRemote: false,
      isFeatured: true,
    },
    {
      slug: 'chevening-scholarship-2025-26',
      title: 'Chevening Scholarship',
      providerName: 'UK Foreign, Commonwealth & Development Office',
      providerUrl: 'https://www.chevening.org',
      categorySlug: 'scholarships',
      shortDescription: "The UK government's global scholarship programme, awarding full scholarships for one-year master's degrees at any UK university.",
      fullDescription: `Chevening is the UK government's international awards programme aimed at developing global leaders. It offers full scholarships for a one-year master's degree at any UK university to outstanding emerging leaders from around the world.

Chevening Scholars are individuals who demonstrate strong leadership potential alongside academic achievement, and who want to make a positive difference in their home country.

The scholarship covers university tuition fees, living expenses, return flights, and other allowances.`,
      benefits: "University tuition fees; monthly living allowance; return economy airfare; thesis/dissertation grant; study travel grant; homeward journey allowance",
      fundingType: 'FULLY_FUNDED',
      fundingCurrency: 'GBP',
      fundingDetails: 'Full scholarship covering tuition, living costs, and travel',
      eligibleCountries: JSON.stringify(['ALL']),
      eligibleCitizenship: JSON.stringify([]),
      excludedCountries: JSON.stringify(['GB', 'US', 'AU', 'CA', 'NZ', 'DE', 'FR']),
      minEducationLevel: 'UNDERGRADUATE',
      requiredFields: JSON.stringify([]),
      minExperience: 2,
      applicationRequirements: "Bachelor's degree (or equivalent), minimum 2 years of work experience, return to home country after scholarship",
      officialUrl: 'https://www.chevening.org',
      applicationUrl: 'https://www.chevening.org/apply/',
      closingDate: null,
      timeZone: 'Europe/London',
      verificationStatus: 'UNVERIFIED',
      sourceUrl: 'https://www.chevening.org/scholarships/who-can-apply/',
      sourceOrg: 'Chevening',
      isFullyFunded: true,
      isRemote: false,
      isFeatured: true,
    },
    {
      slug: 'fulbright-foreign-student-program',
      title: 'Fulbright Foreign Student Program',
      providerName: 'U.S. Department of State',
      providerUrl: 'https://foreign.fulbrightonline.org',
      categorySlug: 'scholarships',
      shortDescription: 'Fully-funded grants for international students to study at U.S. universities at the graduate level.',
      fullDescription: `The Fulbright Foreign Student Program enables graduate students, young professionals, and artists from abroad to study and conduct research in the United States.

Fulbright recipients are selected based on academic excellence, leadership, and the potential to become ambassadors of goodwill between the United States and their home countries.

The program is administered by binational Fulbright Commissions or U.S. Embassies in partner countries, with programme details varying by country.`,
      benefits: 'Tuition and university fees; living stipend; health insurance; round-trip travel; visa fees',
      fundingType: 'FULLY_FUNDED',
      fundingCurrency: 'USD',
      fundingDetails: 'Full scholarship — exact amounts vary by country and university',
      eligibleCountries: JSON.stringify(['ALL']),
      eligibleCitizenship: JSON.stringify([]),
      excludedCountries: JSON.stringify(['US']),
      minEducationLevel: 'UNDERGRADUATE',
      requiredFields: JSON.stringify([]),
      applicationRequirements: 'Academic transcripts, English language test scores, references, research/study proposal, CV',
      officialUrl: 'https://foreign.fulbrightonline.org',
      applicationUrl: 'https://foreign.fulbrightonline.org',
      closingDate: null,
      timeZone: 'America/New_York',
      verificationStatus: 'UNVERIFIED',
      sourceUrl: 'https://foreign.fulbrightonline.org/about/foreign-student-program',
      sourceOrg: 'U.S. Department of State',
      isFullyFunded: true,
      isRemote: false,
      isFeatured: true,
    },
    {
      slug: 'daad-study-scholarship-germany-2025',
      title: 'DAAD Study Scholarships for International Students',
      providerName: 'German Academic Exchange Service (DAAD)',
      providerUrl: 'https://www.daad.de',
      categorySlug: 'scholarships',
      shortDescription: 'Scholarships for international graduates to pursue a postgraduate degree or research at a German university.',
      fullDescription: `The DAAD Study Scholarships support outstanding international graduates who wish to complete a postgraduate degree (master's or PhD) or undertake a research stay at a German higher education institution.

DAAD offers one of the world's largest scholarship programmes. Scholarships cover monthly stipends, travel costs, health insurance, and study allowances.

Germany is a leading destination for international study with many English-taught programmes and world-class research facilities.`,
      benefits: 'Monthly stipend (€934 for graduates); travel allowance; study and research allowance; health insurance contribution',
      fundingType: 'FULLY_FUNDED',
      fundingCurrency: 'EUR',
      fundingAmount: null,
      eligibleCountries: JSON.stringify(['ALL']),
      eligibleCitizenship: JSON.stringify([]),
      excludedCountries: JSON.stringify([]),
      minEducationLevel: 'UNDERGRADUATE',
      requiredFields: JSON.stringify([]),
      gpaRequirement: 3.0,
      applicationRequirements: "Bachelor's degree, language proficiency (German or English depending on programme), CV, motivation letter, work samples or research proposal",
      officialUrl: 'https://www.daad.de/en/',
      applicationUrl: 'https://www.daad.de/en/study-and-research-in-germany/scholarships/daad-scholarships/',
      closingDate: null,
      timeZone: 'Europe/Berlin',
      verificationStatus: 'UNVERIFIED',
      sourceUrl: 'https://www.daad.de/en/study-and-research-in-germany/scholarships/',
      sourceOrg: 'DAAD',
      isFullyFunded: true,
      isRemote: false,
      isFeatured: false,
    },

    // ─ Fellowships
    {
      slug: 'obama-foundation-leaders-africa',
      title: 'Obama Foundation Leaders: Africa Program',
      providerName: 'Obama Foundation',
      providerUrl: 'https://www.obama.org',
      categorySlug: 'fellowships',
      shortDescription: "Leadership development program for emerging African leaders driving change in their communities and countries.",
      fullDescription: `The Obama Foundation Leaders: Africa program is a 10-month leadership program designed to empower emerging leaders across sub-Saharan Africa who are using their skills and talents to serve their communities and country.

Leaders participate in 3-5 day leadership forums held across the continent. They also gain access to online learning modules, a network of peers and mentors, and an annual summit.

The program is free to participants. Travel, accommodation, and meals at in-person convenings are covered.`,
      benefits: 'All programme costs covered; leadership forums across Africa; peer network; mentorship; skills development',
      fundingType: 'FULLY_FUNDED',
      eligibleCountries: JSON.stringify(['DZ', 'AO', 'BJ', 'BW', 'BF', 'BI', 'CM', 'CV', 'CF', 'TD', 'KM', 'CG', 'CD', 'CI', 'DJ', 'EG', 'GQ', 'ER', 'SZ', 'ET', 'GA', 'GM', 'GH', 'GN', 'GW', 'KE', 'LS', 'LR', 'LY', 'MG', 'MW', 'ML', 'MR', 'MU', 'MA', 'MZ', 'NA', 'NE', 'NG', 'RW', 'ST', 'SN', 'SL', 'SO', 'ZA', 'SS', 'SD', 'TZ', 'TG', 'TN', 'UG', 'ZM', 'ZW']),
      eligibleCitizenship: JSON.stringify([]),
      excludedCountries: JSON.stringify([]),
      minEducationLevel: 'UNDERGRADUATE',
      minAge: 25,
      maxAge: 40,
      requiredFields: JSON.stringify([]),
      applicationRequirements: 'Application form, CV, two references, evidence of community impact',
      officialUrl: 'https://www.obama.org/programs/leaders/africa/',
      applicationUrl: 'https://www.obama.org/programs/leaders/africa/',
      closingDate: null,
      timeZone: 'America/Chicago',
      verificationStatus: 'UNVERIFIED',
      sourceUrl: 'https://www.obama.org/programs/leaders/africa/',
      sourceOrg: 'Obama Foundation',
      isFullyFunded: true,
      isRemote: false,
      isFeatured: true,
    },
    {
      slug: 'yali-mandela-washington-fellowship',
      title: 'Mandela Washington Fellowship',
      providerName: 'U.S. Department of State / YALI',
      providerUrl: 'https://yali.state.gov',
      categorySlug: 'fellowships',
      shortDescription: "Flagship fellowship for young African leaders in business, civic engagement, and public management.",
      fullDescription: `The Mandela Washington Fellowship for Young African Leaders is the flagship program of the Young African Leaders Initiative (YALI). It empowers young Africans through academic coursework, leadership training, and networking.

Fellows spend six weeks at a U.S. university, followed by a summit in Washington, D.C., and optional professional development. The Fellowship is fully funded by the U.S. Department of State.

Fellows gain skills in business and entrepreneurship, civic leadership, or public management.`,
      benefits: 'Round-trip travel; living and housing stipend; academic fees; health insurance; leadership training at a U.S. university',
      fundingType: 'FULLY_FUNDED',
      eligibleCountries: JSON.stringify(['DZ', 'AO', 'BJ', 'BW', 'BF', 'BI', 'CM', 'CV', 'CF', 'TD', 'KM', 'CG', 'CD', 'CI', 'DJ', 'EG', 'GQ', 'ER', 'SZ', 'ET', 'GA', 'GM', 'GH', 'GN', 'GW', 'KE', 'LS', 'LR', 'LY', 'MG', 'MW', 'ML', 'MR', 'MU', 'MA', 'MZ', 'NA', 'NE', 'NG', 'RW', 'ST', 'SN', 'SL', 'SO', 'ZA', 'SS', 'SD', 'TZ', 'TG', 'TN', 'UG', 'ZM', 'ZW']),
      minAge: 25,
      maxAge: 35,
      minExperience: 1,
      applicationRequirements: 'CV, personal statement, references, evidence of leadership experience',
      officialUrl: 'https://yali.state.gov/washington/',
      applicationUrl: 'https://yali.state.gov/washington/',
      closingDate: null,
      verificationStatus: 'UNVERIFIED',
      sourceUrl: 'https://yali.state.gov/washington/',
      sourceOrg: 'U.S. Department of State',
      isFullyFunded: true,
      isRemote: false,
      isFeatured: false,
    },

    // ─ Research Grants
    {
      slug: 'wellcome-trust-research-awards-2025',
      title: 'Wellcome Trust Research Awards',
      providerName: 'Wellcome Trust',
      providerUrl: 'https://wellcome.org',
      categorySlug: 'research-grants',
      shortDescription: 'Major research funding for biomedical and health research, supporting scientists at all career stages globally.',
      fullDescription: `Wellcome Trust Research Awards support scientists at all career stages undertaking biomedical research that is relevant to human or animal health.

Wellcome funds research that explores fundamental questions in health and disease, including infectious diseases, global health challenges, and mental health. Awards range from early-career development grants to major research programmes.

Wellcome is committed to funding research worldwide, with a particular emphasis on researchers in low- and middle-income countries.`,
      benefits: 'Research salary; research expenses; equipment; consumables; travel and collaborations; indirect costs',
      fundingType: 'GRANT',
      fundingCurrency: 'GBP',
      eligibleCountries: JSON.stringify(['ALL']),
      minEducationLevel: 'PHD',
      requiredFields: JSON.stringify(['biology', 'medicine', 'health', 'biomedical', 'neuroscience', 'immunology', 'genetics', 'epidemiology']),
      applicationRequirements: 'Research proposal, CV, track record, institutional support letter, ethical approval (where applicable)',
      officialUrl: 'https://wellcome.org/grant-funding',
      applicationUrl: 'https://wellcome.org/grant-funding/schemes',
      verificationStatus: 'UNVERIFIED',
      sourceUrl: 'https://wellcome.org/grant-funding',
      sourceOrg: 'Wellcome Trust',
      isFullyFunded: false,
      isRemote: false,
      isFeatured: false,
    },

    // ─ Internships
    {
      slug: 'un-internship-programme',
      title: 'United Nations Internship Programme',
      providerName: 'United Nations',
      providerUrl: 'https://careers.un.org',
      categorySlug: 'internships',
      shortDescription: 'Internship opportunities across UN offices and agencies worldwide for students and recent graduates.',
      fullDescription: `The United Nations Internship Programme provides students and recent graduates with the opportunity to work with one of the most important global organizations in the world.

Internships are available across UN headquarters in New York and Geneva, as well as in UN offices worldwide. Assignments typically last 2-6 months.

Interns work in areas including peace and security, human rights, sustainable development, humanitarian affairs, and administration.

Note: Many UN internships are unpaid, though some offices offer stipends. Some duty stations offer partial financial support.`,
      benefits: 'Hands-on experience at a leading international organization; professional networking; exposure to global affairs',
      fundingType: 'NO_FUNDING',
      eligibleCountries: JSON.stringify(['ALL']),
      minEducationLevel: 'UNDERGRADUATE',
      requiredFields: JSON.stringify(['international relations', 'law', 'economics', 'communications', 'political science', 'administration', 'social sciences']),
      applicationRequirements: 'Enrollment in a graduate degree or completion of an undergraduate degree; cover letter; CV; academic transcripts',
      officialUrl: 'https://careers.un.org/internship',
      applicationUrl: 'https://careers.un.org/lbw/home.aspx?viewtype=IP',
      verificationStatus: 'UNVERIFIED',
      sourceUrl: 'https://careers.un.org/internship',
      sourceOrg: 'United Nations',
      isFullyFunded: false,
      isRemote: true,
      isFeatured: false,
    },
    {
      slug: 'google-summer-of-code-2025',
      title: 'Google Summer of Code 2025',
      providerName: 'Google',
      providerUrl: 'https://summerofcode.withgoogle.com',
      categorySlug: 'internships',
      shortDescription: 'Global program for new and experienced open-source contributors to work on 3-month programming projects with mentoring organizations.',
      fullDescription: `Google Summer of Code is a global, online program focused on bringing new contributors into open source software development.

Participants work with an open-source organization on a 3-month programming project. Google provides a stipend for successful participants.

The program is open to everyone 18 years or older. Participants do not need to be enrolled in university.

Stipend amounts vary by country based on purchasing power parity.`,
      benefits: 'Stipend (varies by country, ~$1,500–$6,600 USD); mentorship from experienced open-source developers; certificate of completion',
      fundingType: 'STIPEND',
      fundingCurrency: 'USD',
      eligibleCountries: JSON.stringify(['ALL']),
      minAge: 18,
      requiredSkills: JSON.stringify(['programming', 'software development', 'open source', 'git']),
      applicationRequirements: 'Project proposal, coding samples, CV',
      officialUrl: 'https://summerofcode.withgoogle.com',
      applicationUrl: 'https://summerofcode.withgoogle.com/how-it-works',
      closingDate: null,
      verificationStatus: 'UNVERIFIED',
      sourceUrl: 'https://summerofcode.withgoogle.com',
      sourceOrg: 'Google',
      isFullyFunded: false,
      isRemote: true,
      isFeatured: true,
    },

    // ─ Graduate Programmes
    {
      slug: 'erasmus-mundus-joint-masters',
      title: 'Erasmus Mundus Joint Master Degrees',
      providerName: 'European Commission',
      providerUrl: 'https://erasmus-plus.ec.europa.eu',
      categorySlug: 'graduate-programmes',
      shortDescription: "Prestigious European master's programmes offering fully-funded scholarships to top international students to study in multiple European countries.",
      fullDescription: `Erasmus Mundus Joint Master Degrees are integrated study programmes at master's level that students carry out in at least two of the participating higher education institutions from different European countries.

The programme is funded by the European Commission and offers scholarships covering tuition fees, travel costs, installation costs, and a monthly living allowance.

Over 150 programmes are available across sciences, humanities, social sciences, engineering, and more.`,
      benefits: 'Tuition fee waiver; €1,400/month living allowance (non-EU students); travel and installation costs; insurance',
      fundingType: 'FULLY_FUNDED',
      fundingCurrency: 'EUR',
      fundingAmount: null,
      eligibleCountries: JSON.stringify(['ALL']),
      minEducationLevel: 'UNDERGRADUATE',
      applicationRequirements: "Bachelor's degree, language requirements (varies by programme), motivation letter, CV, references",
      officialUrl: 'https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en',
      applicationUrl: 'https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en',
      closingDate: null,
      verificationStatus: 'UNVERIFIED',
      sourceUrl: 'https://erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals/students/erasmus-mundus-joint-masters',
      sourceOrg: 'European Commission',
      isFullyFunded: true,
      isRemote: false,
      isFeatured: true,
    },

    // ─ Competitions
    {
      slug: 'hult-prize-2025',
      title: 'Hult Prize 2025',
      providerName: 'Hult Prize Foundation',
      providerUrl: 'https://www.hultprize.org',
      categorySlug: 'competitions',
      shortDescription: "World's largest student competition for social entrepreneurship — $1M prize for the best social enterprise.",
      fullDescription: `The Hult Prize is the world's largest student competition aimed at solving pressing social issues through the power of social entrepreneurship.

Each year, the competition challenges student teams to design a scalable social enterprise addressing a specific global challenge.

Teams compete at on-campus events, regional competitions, and a global accelerator before the final pitch for the $1,000,000 prize.

Open to any student currently enrolled at a college or university worldwide.`,
      benefits: '$1,000,000 prize for the winning team; intensive accelerator programme; mentorship; global network',
      fundingType: 'PRIZE',
      fundingCurrency: 'USD',
      fundingAmount: 1000000,
      eligibleCountries: JSON.stringify(['ALL']),
      minEducationLevel: 'UNDERGRADUATE',
      maxEducationLevel: 'PHD',
      requiredSkills: JSON.stringify(['entrepreneurship', 'innovation', 'business']),
      applicationRequirements: 'Team of 2-4 students; business concept pitch; must be currently enrolled students',
      officialUrl: 'https://www.hultprize.org',
      applicationUrl: 'https://www.hultprize.org/compete/',
      closingDate: null,
      verificationStatus: 'UNVERIFIED',
      sourceUrl: 'https://www.hultprize.org/compete/',
      sourceOrg: 'Hult Prize Foundation',
      isFullyFunded: false,
      isRemote: false,
      isFeatured: false,
    },

    // ─ Accelerators
    {
      slug: 'ycombinator-startup-school',
      title: 'Y Combinator Startup School',
      providerName: 'Y Combinator',
      providerUrl: 'https://www.startupschool.org',
      categorySlug: 'accelerators',
      shortDescription: 'Free 10-week online program from Y Combinator for startup founders building companies at any stage.',
      fullDescription: `Y Combinator Startup School is a free 10-week online program designed to help startup founders build successful companies.

The program includes video lectures from successful founders and YC partners, group sessions with other founders, and optional office hours with YC partners.

Startup School is fully online and open to founders anywhere in the world building any kind of company.`,
      benefits: 'Free access to YC curriculum; group sessions with peer founders; YC alumni network access; optional YC application review',
      fundingType: 'NO_FUNDING',
      eligibleCountries: JSON.stringify(['ALL']),
      requiredSkills: JSON.stringify(['entrepreneurship', 'startup', 'product']),
      applicationRequirements: 'Working on a startup idea or early-stage company; no minimum revenue or traction required',
      officialUrl: 'https://www.startupschool.org',
      applicationUrl: 'https://www.startupschool.org',
      closingDate: null,
      verificationStatus: 'UNVERIFIED',
      sourceUrl: 'https://www.startupschool.org',
      sourceOrg: 'Y Combinator',
      isFullyFunded: false,
      isRemote: true,
      isFeatured: false,
    },

    // ─ Leadership
    {
      slug: 'atlas-corps-fellowship-2025',
      title: 'Atlas Corps Fellowship',
      providerName: 'Atlas Corps',
      providerUrl: 'https://atlascorps.org',
      categorySlug: 'leadership-programmes',
      shortDescription: 'Fellowship program placing skilled professionals from around the world at leading U.S. nonprofits and NGOs for 12-18 months.',
      fullDescription: `Atlas Corps is a leadership development organization that places skilled professionals from around the world at leading nonprofits and social-change organizations in the United States.

Fellows serve 12-18 months at a U.S. host organization, gaining professional skills and cross-cultural experience, while also delivering high-impact capacity building support to their host.

Fellows receive a stipend, housing support, health insurance, and leadership training throughout the fellowship.`,
      benefits: 'Monthly stipend; housing assistance; health insurance; leadership development training; U.S. professional experience',
      fundingType: 'STIPEND',
      fundingCurrency: 'USD',
      eligibleCountries: JSON.stringify(['ALL']),
      eligibleCitizenship: JSON.stringify([]),
      excludedCountries: JSON.stringify(['US']),
      minEducationLevel: 'UNDERGRADUATE',
      minExperience: 2,
      requiredFields: JSON.stringify(['nonprofit management', 'social work', 'communications', 'education', 'health', 'environment', 'technology']),
      applicationRequirements: "Bachelor's degree; 2+ years work experience; English proficiency; commitment to social change; references",
      officialUrl: 'https://atlascorps.org/fellowship/',
      applicationUrl: 'https://atlascorps.org/fellowship/',
      closingDate: null,
      verificationStatus: 'UNVERIFIED',
      sourceUrl: 'https://atlascorps.org/fellowship/',
      sourceOrg: 'Atlas Corps',
      isFullyFunded: false,
      isRemote: false,
      isFeatured: false,
    },

    // ─ Exchange Programmes
    {
      slug: 'hubert-humphrey-fellowship-2025',
      title: 'Hubert H. Humphrey Fellowship Program',
      providerName: 'U.S. Department of State (Bureau of Educational and Cultural Affairs)',
      providerUrl: 'https://www.humphreyfellowship.org',
      categorySlug: 'exchange-programmes',
      shortDescription: "Ten-month professional enrichment program for mid-career professionals from designated countries to study and work in the United States.",
      fullDescription: `The Hubert H. Humphrey Fellowship Program brings accomplished mid-career professionals to the United States for ten months of professional enrichment.

Fellows are placed at U.S. universities where they participate in non-degree academic coursework, professional development, mentoring, and networking.

The program is fully funded and targets professionals in fields such as education, public health, law, economic development, and communications.`,
      benefits: 'Tuition and fees; monthly maintenance allowance; round-trip air travel; accident and sickness insurance; professional development funding',
      fundingType: 'FULLY_FUNDED',
      fundingCurrency: 'USD',
      eligibleCountries: JSON.stringify(['AF', 'BD', 'BJ', 'BO', 'BF', 'BI', 'CM', 'CF', 'TD', 'CI', 'CD', 'ER', 'SZ', 'ET', 'GH', 'GN', 'GY', 'HT', 'HN', 'ID', 'JM', 'KE', 'LB', 'LR', 'MG', 'MW', 'ML', 'MR', 'MA', 'MZ', 'NA', 'NE', 'NG', 'PK', 'PG', 'PH', 'RW', 'SN', 'SL', 'SO', 'ZA', 'SS', 'SD', 'TZ', 'TG', 'TT', 'TN', 'UG', 'ZM', 'ZW', 'IN', 'NP', 'LK']),
      minEducationLevel: 'UNDERGRADUATE',
      minExperience: 5,
      applicationRequirements: "5+ years professional experience; undergraduate degree; English proficiency; commitment to return home after program",
      officialUrl: 'https://www.humphreyfellowship.org',
      applicationUrl: 'https://www.humphreyfellowship.org/apply/',
      closingDate: null,
      verificationStatus: 'UNVERIFIED',
      sourceUrl: 'https://www.humphreyfellowship.org/program/',
      sourceOrg: 'U.S. Department of State',
      isFullyFunded: true,
      isRemote: false,
      isFeatured: false,
    },

    // ─ Training / Professional Development
    {
      slug: 'ilo-international-training-centre',
      title: 'ILO International Training Centre Fellowships',
      providerName: 'International Labour Organization (ILO)',
      providerUrl: 'https://www.itcilo.org',
      categorySlug: 'training-programmes',
      shortDescription: 'Professional training courses and fellowships on labour, development, and governance topics for professionals from developing countries.',
      fullDescription: `The ILO International Training Centre in Turin, Italy offers a range of professional development programmes for government officials, civil society leaders, and development practitioners.

Fellowships and sponsored places are available for professionals from developing countries to attend residential and online programmes on topics including labour rights, sustainable development, public administration, and project management.

The Centre is the training arm of the International Labour Organization and United Nations Development Programme.`,
      benefits: 'Residential accommodation (where applicable); full training programme access; certificate of completion; international networking',
      fundingType: 'FULLY_FUNDED',
      fundingCurrency: 'EUR',
      eligibleCountries: JSON.stringify(['ALL']),
      minEducationLevel: 'UNDERGRADUATE',
      minExperience: 2,
      requiredFields: JSON.stringify(['public policy', 'development', 'economics', 'administration', 'labour', 'HR']),
      applicationRequirements: "Professional background in relevant field; employer nomination recommended; English or French proficiency",
      officialUrl: 'https://www.itcilo.org',
      applicationUrl: 'https://www.itcilo.org/programmes',
      verificationStatus: 'UNVERIFIED',
      sourceUrl: 'https://www.itcilo.org/fellowships',
      sourceOrg: 'ILO-ITC',
      isFullyFunded: true,
      isRemote: false,
      isFeatured: false,
    },
  ]

  // ── Insert Opportunities ──────────────────────────────────────────────────
  for (const opp of opportunities) {
    const { categorySlug, ...rest } = opp
    const categoryId = catMap[categorySlug]
    if (!categoryId) {
      console.warn(`Category not found: ${categorySlug}`)
      continue
    }

    await prisma.opportunity.upsert({
      where: { slug: rest.slug },
      update: { ...rest, categoryId },
      create: { ...rest, categoryId },
    })

    console.log(`✓ ${rest.title}`)
  }

  // ── Accounts ───────────────────────────────────────────────────────────────
  // Credentials come from the environment. Development falls back to known demo
  // values; production refuses to create accounts without explicit settings.
  const isProd = process.env.NODE_ENV === 'production'
  const accounts = [
    {
      email: process.env.SEED_ADMIN_EMAIL ?? (isProd ? undefined : 'admin@globetunity.local'),
      password: process.env.SEED_ADMIN_PASSWORD ?? (isProd ? undefined : 'dev-admin-password'),
      name: 'Globetunity Admin',
      role: 'SUPER_ADMIN',
      profile: { onboardingComplete: true, onboardingStep: 5 },
    },
    {
      email: isProd ? undefined : 'demo@globetunity.local',
      password: isProd ? undefined : 'dev-demo-password',
      name: 'Demo User',
      role: 'USER',
      profile: {
        countryOfResidence: 'NG',
        countryOfCitizenship: 'NG',
        educationLevel: 'UNDERGRADUATE',
        fieldOfStudy: 'Computer Science',
        institution: 'University of Lagos',
        graduationYear: 2025,
        employmentStatus: 'STUDENT',
        skills: JSON.stringify(['programming', 'python', 'data analysis', 'machine learning']),
        careerInterests: JSON.stringify(['technology', 'AI', 'entrepreneurship']),
        preferredCategories: JSON.stringify(['scholarships', 'fellowships', 'internships']),
        wantFullyFunded: true,
        wantInternational: true,
        onboardingComplete: true,
        onboardingStep: 5,
      },
    },
  ]

  for (const a of accounts) {
    if (!a.email || !a.password) {
      console.log(`- skipped ${a.name}: set credentials in the environment to create it`)
      continue
    }
    if (a.password.length < 12 && isProd) throw new Error(`${a.name}: password too short for production`)
    await prisma.user.upsert({
      where: { email: a.email },
      update: {},
      create: {
        name: a.name,
        email: a.email,
        password: await bcrypt.hash(a.password, 12),
        role: a.role,
        profile: { create: a.profile },
      },
    })
    console.log(`👤 ${a.name}: ${a.email}${isProd ? '' : ` / ${a.password}`}`)
  }

  console.log('\n✅ Seed complete!')
}

async function upsertCategory(data: {
  slug: string
  name: string
  icon?: string
  color?: string
  sortOrder?: number
}) {
  return prisma.opportunityCategory.upsert({
    where: { slug: data.slug },
    update: data,
    create: { ...data, isActive: true },
  })
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e)
    prisma.$disconnect()
    process.exit(1)
  })
