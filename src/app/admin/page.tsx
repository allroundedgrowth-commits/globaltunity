import Link from 'next/link'
import { qualityOverview } from '@/lib/services/admin'
import { RunExpiryButton } from '@/components/admin/AdminButtons'
import { VERIFICATION_LABELS, type VerificationStatus } from '@/types'

export const metadata = { title: 'Admin · Data quality' }

export default async function AdminHome() {
  const q = await qualityOverview()
  const tile = (label: string, value: number, href: string, warn = false) => (
    <Link key={label} href={href} className="card p-4 hover:border-brand-200">
      <p className="text-sm text-surface-500">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${warn && value > 0 ? 'text-warning-600' : 'text-surface-900'}`}>{value}</p>
    </Link>
  )
  return (
    <>
      <h1 className="text-2xl font-bold text-surface-900 mb-1">Data quality</h1>
      <p className="text-sm text-surface-500 mb-6">{q.total} listings in total. All figures are live counts.</p>

      <h2 className="font-semibold text-surface-900 mb-3">By checking status</h2>
      <div className="grid sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-8">
        {(['VERIFIED', 'PENDING', 'UNVERIFIED', 'EXPIRED', 'ARCHIVED'] as VerificationStatus[]).map((s) =>
          tile(VERIFICATION_LABELS[s], q.byVerification[s] ?? 0, `/admin/opportunities?verification=${s}`, s === 'PENDING' || s === 'UNVERIFIED'))}
      </div>

      <h2 className="font-semibold text-surface-900 mb-3">Needs work (active listings)</h2>
      <div className="grid sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-8">
        {tile('Open reports', q.openReports, '/admin/reports', true)}
        {tile('No source page', q.missingSource, '/admin/opportunities?status=ACTIVE', true)}
        {tile('No deadline and round not set', q.missingDeadline, '/admin/opportunities?status=ACTIVE', true)}
        {tile(`Verified over ${q.staleDays} days ago`, q.staleVerified, '/admin/opportunities?verification=VERIFIED', true)}
        {tile('Past deadline, still active', q.pastDue, '/admin/opportunities?status=ACTIVE', true)}
      </div>

      <div className="card p-5">
        <h2 className="font-semibold text-surface-900 mb-1">Expire past deadlines</h2>
        <p className="text-sm text-surface-600 mb-3">Public pages already hide listings past their deadline. This updates their stored status and writes an audit entry.</p>
        <RunExpiryButton />
      </div>
    </>
  )
}
