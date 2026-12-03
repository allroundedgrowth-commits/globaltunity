import Link from 'next/link'
import { buttonClass } from '@/components/ui/button-styles'
import { ArrowRight, Globe, Zap, Shield, Users, Search, ChevronRight, Star, TrendingUp } from 'lucide-react'
import { OpportunityCard } from '@/components/opportunities/OpportunityCard'
import { getFeaturedOpportunities, getCategories } from '@/lib/db/opportunities'
import { Badge } from '@/components/ui/Badge'
import { COUNTRIES } from '@/lib/utils/countries'
import prisma from '@/lib/db/client'
import { HeroCarousel } from '@/components/landing/HeroCarousel'

export const revalidate = 3600

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Create Your Profile',
    description: 'Tell us about your education, skills, background, and goals. The more we know, the better we match.',
    icon: Users,
    color: 'bg-brand-50 text-brand-600',
  },
  {
    step: '02',
    title: 'Discover Opportunities',
    description: 'Browse scholarships, fellowships, grants, internships and more, each linked to its official source.',
    icon: Search,
    color: 'bg-accent-50 text-accent-600',
  },
  {
    step: '03',
    title: 'Check Your Eligibility',
    description: 'Our matching engine evaluates every requirement against your profile and shows you exactly why you qualify.',
    icon: Zap,
    color: 'bg-success-50 text-success-600',
  },
  {
    step: '04',
    title: 'Apply with Confidence',
    description: 'Track your applications, manage deadlines, and use AI-powered assistance to prepare winning applications.',
    icon: TrendingUp,
    color: 'bg-warning-50 text-warning-600',
  },
]


const OPPORTUNITY_CATEGORIES_PREVIEW = [
  { slug: 'scholarships', name: 'Scholarships', icon: '🎓', color: '#6366f1' },
  { slug: 'fellowships', name: 'Fellowships', icon: '🤝', color: '#8b5cf6' },
  { slug: 'research-grants', name: 'Research Grants', icon: '🔬', color: '#06b6d4' },
  { slug: 'internships', name: 'Internships', icon: '💼', color: '#10b981' },
  { slug: 'accelerators', name: 'Accelerators', icon: '🚀', color: '#f97316' },
  { slug: 'exchange-programmes', name: 'Exchange Programmes', icon: '✈️', color: '#14b8a6' },
  { slug: 'competitions', name: 'Competitions', icon: '🏆', color: '#ef4444' },
  { slug: 'leadership-programmes', name: 'Leadership', icon: '⭐', color: '#a855f7' },
]

const FAQ = [
  {
    q: 'Is Globetunity free to use?',
    a: 'Yes — the core platform, including opportunity discovery, search, and eligibility matching, is free. Pro features for advanced matching and application assistance will be available on a subscription basis.',
  },
  {
    q: 'How does the matching engine work?',
    a: 'Our matching engine evaluates every opportunity against your profile across multiple dimensions: country eligibility, citizenship, education level, field of study, age, experience, and skills. It gives each factor a mandatory or advisory classification — a mandatory requirement that is unmet means you are not eligible, regardless of how strong your other scores are.',
  },
  {
    q: 'Are the opportunities on Globetunity real?',
    a: 'Yes. All listed opportunities are real programmes from official organisations. We display verification status on every opportunity and link to official sources. Never fabricated deadlines, amounts, or requirements.',
  },
  {
    q: 'Which countries are supported?',
    a: 'All countries. Globetunity is designed for global use from its first release. We support users from every country, and opportunity eligibility is determined by the actual requirements of each programme.',
  },
  {
    q: 'How does the AI assistant work?',
    a: 'The Globetunity Assistant uses actual opportunity data and your profile to answer questions about eligibility, requirements, and applications. It clearly distinguishes official information from AI-generated guidance, and encourages you to verify everything at official sources.',
  },
]

export default async function HomePage() {
  const [featured, categories, activeCount] = await Promise.all([
    getFeaturedOpportunities(6),
    getCategories(),
    prisma.opportunity.count({ where: { status: 'ACTIVE' } }),
  ])

  // Every figure here is computed. Nothing is typed in by hand.
  const STATS = [
    { value: String(activeCount), label: 'Opportunities listed', sub: 'Each links to its official source' },
    { value: String(COUNTRIES.length), label: 'Countries and territories', sub: 'Selectable in every profile' },
    { value: String(categories.length), label: 'Opportunity types', sub: 'From scholarships to accelerators' },
  ]

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-brand-950">

        <div className="container-page relative pt-16 pb-24 lg:pt-24 lg:pb-28">
          <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_.95fr]">
            <div className="max-w-3xl">
            {/* Hackathon badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-white/80 text-xs font-medium mb-6 backdrop-blur-sm">
              <Star size={12} className="text-yellow-400 fill-current" />
              Kiroween 2026 Hackathon Entry
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white leading-tight tracking-tight mb-6 text-balance">
              Your World.{' '}
              <span className="text-brand-300">
                Your Opportunities.
              </span>
            </h1>

            <p className="text-lg sm:text-xl text-white/70 leading-relaxed mb-8 max-w-2xl">
              Discover scholarships, fellowships, grants, internships, and global programmes
              matched to your education, skills, and ambitions. AI-powered eligibility intelligence
              for everyone, everywhere.
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <Link href="/auth/register" className={buttonClass({variant: 'inverse', size: 'lg'}, 'w-full sm:w-auto')}>
                Find My Opportunities <ArrowRight size={16} />
              </Link>
              <Link href="/opportunities" className={buttonClass({variant: 'inverse-ghost', size: 'lg'}, 'w-full sm:w-auto')}>Explore Opportunities</Link>
            </div>

            {/* Trust signals */}
            <p className="text-xs text-white/70 mt-6">
              Discover. Qualify. Apply. Achieve.
            </p>
          </div>
          <HeroCarousel slides={[
            { image: 'https://images.pexels.com/photos/8199759/pexels-photo-8199759.jpeg?auto=compress&cs=tinysrgb&w=1200', source: 'https://www.pexels.com/photo/students-studying-in-a-library-using-laptop-and-books-8199759/', alt: 'Students studying with a laptop and books in a library', title: 'Find opportunities that fit your goals.' },
            { image: 'https://images.pexels.com/photos/4497761/pexels-photo-4497761.jpeg?auto=compress&cs=tinysrgb&w=1200', source: 'https://www.pexels.com/photo/crop-college-student-using-laptop-in-park-4497761/', alt: 'Student using a laptop outdoors', title: 'Discover options from anywhere.' },
            { image: 'https://images.pexels.com/photos/8500356/pexels-photo-8500356.jpeg?auto=compress&cs=tinysrgb&w=1200', source: 'https://www.pexels.com/photo/students-studying-while-sitting-on-concrete-stairs-8500356/', alt: 'Students studying together with laptops', title: 'Turn discovery into action.' },
          ]} />
          </div>
        </div>

        {/* Wave divider */}
        <div className="absolute -bottom-px left-0 right-0" aria-hidden>
          <svg className="block w-full" preserveAspectRatio="none" viewBox="0 0 1440 48" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M0 48L1440 48L1440 0C1440 0 1200 48 720 48C240 48 0 0 0 0L0 48Z" fill="white" />
          </svg>
        </div>
      </section>

      {/* ── Stats ─────────────────────────────────────────────────────────── */}
      <section className="py-14 bg-white border-b border-surface-100">
        <div className="container-page">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {STATS.map((stat) => (
              <div key={stat.label} className="text-center">
                <p className="text-3xl lg:text-4xl font-extrabold text-brand-600 mb-1">{stat.value}</p>
                <p className="text-sm font-semibold text-surface-900 mb-0.5">{stat.label}</p>
                <p className="text-xs text-surface-500">{stat.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Category Navigation ───────────────────────────────────────────── */}
      <section className="section bg-surface-50">
        <div className="container-page">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-surface-900 mb-3">
              Every Opportunity Type
            </h2>
            <p className="text-surface-500 max-w-xl mx-auto">
              From fully-funded scholarships to startup accelerators — discover programmes matched to your goals.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {OPPORTUNITY_CATEGORIES_PREVIEW.map((cat) => (
              <Link
                key={cat.slug}
                href={`/opportunities?category=${cat.slug}`}
                className="group flex flex-col items-center gap-2 p-4 bg-white rounded-xl border border-surface-200 hover:border-brand-200 hover:shadow-card-hover transition-all text-center"
              >
                <span className="text-2xl">{cat.icon}</span>
                <span className="text-xs font-medium text-surface-700 group-hover:text-brand-700 transition-colors leading-tight">
                  {cat.name}
                </span>
              </Link>
            ))}
          </div>

          <div className="text-center mt-6">
            <Link href="/opportunities" className={buttonClass({variant: 'secondary'})}>Browse all categories <ChevronRight size={15} /></Link>
          </div>
        </div>
      </section>

      {/* ── How It Works ─────────────────────────────────────────────────── */}
      <section className="section bg-white">
        <div className="container-page">
          <div className="text-center mb-12">
            <Badge variant="brand" className="mb-3">How it works</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold text-surface-900 mb-3">
              From Profile to Application in Four Steps
            </h2>
            <p className="text-surface-500 max-w-xl mx-auto">
              Globetunity removes the guesswork from opportunity discovery and application.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOW_IT_WORKS.map((step, i) => (
              <div key={step.step} className="relative">
                {i < HOW_IT_WORKS.length - 1 && (
                  <div className="hidden lg:block absolute top-8 left-full w-full h-px bg-surface-200 z-0" style={{ width: 'calc(100% - 32px)', left: '50%' }} />
                )}
                <div className="relative z-10">
                  <div className={`w-14 h-14 rounded-2xl ${step.color} flex items-center justify-center mb-4`}>
                    <step.icon size={22} />
                  </div>
                  <span className="text-xs font-bold text-surface-500 mb-1 block">{step.step}</span>
                  <h3 className="font-semibold text-surface-900 mb-2">{step.title}</h3>
                  <p className="text-sm text-surface-600 leading-relaxed">{step.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Matching Engine Callout ───────────────────────────────────────── */}
      <section className="section bg-brand-950">
        <div className="container-page">
          <div className="max-w-4xl mx-auto">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div>
                <span className="inline-block mb-4 rounded-full border border-brand-700 bg-brand-800 px-2.5 py-1 text-xs font-medium text-brand-100">
                  Globetunity Intelligence
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4">
                  Transparent Eligibility. No Guessing.
                </h2>
                <p className="text-brand-200 leading-relaxed mb-6">
                  Every match comes with its reasons: why you qualify, what you still need to confirm, and what might stop you from applying.
                </p>
                <ul className="space-y-3">
                  {[
                    'Mandatory requirements evaluated separately from preferences',
                    'Missing profile data = unknown status, not an assumed pass',
                    'Country, citizenship, education, age — every requirement checked',
                    'Transparent breakdown of every scoring factor',
                  ].map((item, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-brand-100">
                      <div className="w-5 h-5 rounded-full bg-brand-500 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 12 12">
                          <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-8">
                  <Link href="/auth/register" className={buttonClass({variant: 'inverse'})}>Get Your Match Scores <ArrowRight size={15} /></Link>
                </div>
              </div>

              {/* Illustration of the match panel. Not real data, and labelled as such. */}
              <div className="bg-white rounded-2xl p-6 shadow-modal" aria-label="Example match result">
                <p className="text-xs font-semibold uppercase tracking-wide text-surface-400 mb-4">Example only</p>
                <div className="flex items-center gap-3 mb-5">
                  <div className="text-2xl">🎓</div>
                  <div>
                    <p className="text-xs text-surface-500">Scholarships</p>
                    <p className="font-semibold text-surface-900 text-sm">An example scholarship</p>
                  </div>
                  <div className="ml-auto">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-50 text-brand-700">
                      <Zap size={11} className="fill-current" /> 78 · Eligible
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  {[
                    { icon: '✓', text: 'Your country of residence is on the eligible list', color: 'text-success-600' },
                    { icon: '✓', text: 'Your education level meets the minimum', color: 'text-success-600' },
                    { icon: '✓', text: 'Your experience meets the stated minimum', color: 'text-success-600' },
                    { icon: '?', text: 'Grade not in your profile, so this needs confirming', color: 'text-warning-600' },
                  ].map((item, i) => (
                    <div key={i} className={`flex items-center gap-2 text-xs ${item.color}`}>
                      <span className="font-bold w-4">{item.icon}</span>
                      <span>{item.text}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-5 pt-4 border-t border-surface-100 flex items-center justify-between">
                  <span className="text-xs text-surface-400">Real results appear on each opportunity once you sign in.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Featured Opportunities ───────────────────────────────────────── */}
      {featured.length > 0 && (
        <section className="section bg-white">
          <div className="container-page">
            <div className="flex items-end justify-between mb-8">
              <div>
                <Badge variant="brand" className="mb-2">Featured</Badge>
                <h2 className="text-2xl sm:text-3xl font-bold text-surface-900">
                  Opportunities Open Now
                </h2>
              </div>
              <Link href="/opportunities" className="text-sm font-medium text-brand-600 hover:text-brand-700 flex items-center gap-1">
                View all <ChevronRight size={15} />
              </Link>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {featured.map((opp) => (
                <OpportunityCard key={opp.id} opportunity={opp} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Global Reach ─────────────────────────────────────────────────── */}
      <section className="section bg-surface-50">
        <div className="container-page">
          <div className="text-center max-w-2xl mx-auto">
            <Globe size={40} className="text-brand-500 mx-auto mb-4" />
            <h2 className="text-2xl sm:text-3xl font-bold text-surface-900 mb-4">
              Truly Global from Day One
            </h2>
            <p className="text-surface-600 leading-relaxed mb-6">
              Globetunity supports users from every country worldwide. South Asia, Africa, East Asia, 
              Europe, the Americas, the Middle East, Oceania — no region is an afterthought. 
              Every user gets the same quality of opportunity matching and support.
            </p>
            <div className="flex flex-wrap justify-center gap-2 text-2xl mb-8">
              {['🇮🇳', '🇳🇬', '🇧🇷', '🇧🇩', '🇵🇰', '🇵🇭', '🇰🇪', '🇮🇩', '🇪🇬', '🇺🇬', '🇬🇭', '🇻🇳', '🇲🇦', '🇸🇳', '🇹🇿'].map((flag) => (
                <span key={flag} className="text-3xl">{flag}</span>
              ))}
              <span className="text-sm text-surface-500 self-center ml-2">and every other country</span>
            </div>
            <Link href="/auth/register" className={buttonClass({size: 'lg'})}>Join from Your Country <ArrowRight size={15} /></Link>
          </div>
        </div>
      </section>

      {/* ── Trust ────────────────────────────────────────────────────────── */}
      <section className="py-14 bg-white border-t border-surface-100">
        <div className="container-page">
          <div className="grid sm:grid-cols-3 gap-8 text-center">
            {[
              {
                icon: <Shield className="text-success-500 mx-auto mb-3" size={28} />,
                title: 'Verified Opportunities',
                desc: 'Every opportunity is linked to its official source. Verification status is clearly shown on every listing.',
              },
              {
                icon: <Zap className="text-brand-500 mx-auto mb-3" size={28} />,
                title: 'Transparent Matching',
                desc: 'No black-box algorithms. Every match score is explained, and every criterion is visible.',
              },
              {
                icon: <Globe className="text-accent-500 mx-auto mb-3" size={28} />,
                title: 'No Regional Bias',
                desc: 'Built for the world. Country eligibility is always determined by the actual requirements of each opportunity.',
              },
            ].map((item, i) => (
              <div key={i} className="px-4">
                {item.icon}
                <h3 className="font-semibold text-surface-900 mb-2">{item.title}</h3>
                <p className="text-sm text-surface-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────────────────── */}
      <section className="section bg-surface-50">
        <div className="container-page max-w-3xl">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-surface-900 mb-3">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {FAQ.map((item, i) => (
              <details key={i} className="card group">
                <summary className="flex items-center justify-between p-5 cursor-pointer list-none font-medium text-surface-900 select-none hover:text-brand-700 transition-colors">
                  {item.q}
                  <ChevronRight size={16} className="text-surface-400 group-open:rotate-90 transition-transform" />
                </summary>
                <div className="px-5 pb-5 text-sm text-surface-600 leading-relaxed">
                  {item.a}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA Banner ───────────────────────────────────────────────────── */}
      <section className="py-20 bg-brand-gradient">
        <div className="container-page text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4">
            Ready to Discover Your Opportunities?
          </h2>
          <p className="text-white/70 mb-8 max-w-lg mx-auto">
            Create your profile in minutes and start seeing opportunities matched to your unique background and goals.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/auth/register" className={buttonClass({variant: 'inverse', size: 'lg'}, 'w-full sm:w-auto')}>Get Started — It&rsquo;s Free <ArrowRight size={16} /></Link>
            <Link href="/opportunities" className={buttonClass({variant: 'inverse-ghost', size: 'lg'}, 'w-full sm:w-auto')}>Browse Opportunities First</Link>
          </div>
        </div>
      </section>
    </>
  )
}
