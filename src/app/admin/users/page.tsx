import { redirect } from 'next/navigation'
import { listUsers } from '@/lib/services/admin'
import { AppError } from '@/lib/errors'
import { RoleSelect } from '@/components/admin/AdminButtons'

export const metadata = { title: 'Admin · Users' }

export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = (await searchParams).q?.slice(0, 100)
  let users
  try {
    users = await listUsers(q)
  } catch (e) {
    if (e instanceof AppError && e.code === 'FORBIDDEN') redirect('/admin')
    throw e
  }
  return (
    <>
      <h1 className="text-2xl font-bold text-surface-900 mb-1">Users and roles</h1>
      <p className="text-sm text-surface-500 mb-4">Only super admins can change roles. The last super admin cannot be demoted.</p>
      <form className="mb-4"><label htmlFor="uq" className="sr-only">Search users</label><input id="uq" name="q" defaultValue={q} placeholder="Email or name" className="input w-72" /></form>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-50 text-left text-surface-500"><tr><th className="p-3">User</th><th className="p-3">Joined</th><th className="p-3">Role</th></tr></thead>
          <tbody className="divide-y divide-surface-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="p-3">{u.name ?? '—'}<div className="text-xs text-surface-500">{u.email}</div></td>
                <td className="p-3">{u.createdAt.toISOString().slice(0, 10)}</td>
                <td className="p-3"><RoleSelect userId={u.id} role={u.role} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
