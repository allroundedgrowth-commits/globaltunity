/**
 * Globetunity Seed Data
 *
 * Categories and development accounts. Opportunity records live in
 * data/opportunities/curated.json and are loaded through the importer.
 * Data reflects publicly available programme information.
 * Always verify deadlines and requirements at official sources.
 */

import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { importOpportunities } from '../src/lib/ingest/import'
import { JsonFileSource } from '../src/lib/ingest/json-file-source'
import { sealSecret } from '../src/lib/auth/secret-box'
import { DEV_ADMIN_TOTP_SECRET } from '../src/lib/auth/dev-totp'
import { normaliseEmail, seedAdmin } from '../src/lib/db/seed-admin'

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

  void categories

  // ── Opportunities ───────────────────────────────────────────────────────────
  // Loaded through the same validated importer used for every other source.
  const result = await importOpportunities(new JsonFileSource('data/opportunities/curated.json'))
  console.log(`Opportunities: ${result.created.length} created, ${result.updated.length} updated, ${result.unchanged.length} unchanged`)
  if (result.invalid.length) {
    for (const i of result.invalid) console.error(`  ✗ #${i.index} ${i.title ?? ''} [${i.path}] ${i.message}`)
    throw new Error('Seed data failed validation')
  }

  // ── Accounts ───────────────────────────────────────────────────────────────
  // Credentials come from the environment. Development falls back to known demo
  // values; production refuses to create accounts without explicit settings.
  // Any Vercel build counts as production, so public dev credentials can never reach a deployed database.
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'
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
    a.email = normaliseEmail(a.email)
    if (a.role === 'SUPER_ADMIN') {
      const reset = process.env.SEED_ADMIN_RESET === 'true'
      const result = await seedAdmin(prisma, { email: a.email, password: a.password, name: a.name, reset, profile: a.profile })
      if (result === 'unchanged') {
        console.log(`ℹ ${a.name}: ${a.email} already exists, password and role left as they are (set SEED_ADMIN_RESET=true once to reset them)`)
      } else if (result === 'reset') {
        console.log(`🔁 ${a.name}: ${a.email} password reset and role set to SUPER_ADMIN. Remove SEED_ADMIN_RESET now.`)
      }
    } else {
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
    }
    // Development only: the dev admin gets a fixed, documented TOTP secret so local and CI
    // e2e tests can sign in. Production admins enrol on first sign-in instead.
    if (!isProd && a.role === 'SUPER_ADMIN') {
      if (!process.env.AUTH_SECRET) throw new Error('AUTH_SECRET is needed to seed the dev admin (set it in .env)')
      await prisma.user.updateMany({
        where: { email: a.email, totpEnabledAt: null },
        data: { totpSecret: sealSecret(DEV_ADMIN_TOTP_SECRET, process.env.AUTH_SECRET), totpEnabledAt: new Date(), recoveryCodes: '[]' },
      })
      console.log(`🔐 ${a.name} two-factor key (development only): ${DEV_ADMIN_TOTP_SECRET}`)
    }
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
