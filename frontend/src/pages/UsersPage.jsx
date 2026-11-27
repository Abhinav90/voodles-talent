import React, { useEffect, useState } from 'react'
import { KeyRound, Plus, Shield } from 'lucide-react'
import api from '../api/client'

export default function UsersPage() {
  const [users, setUsers] = useState([])
  const [perms, setPerms] = useState([])
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role: 'recruiter' })

  const load = async () => {
    const [u, p] = await Promise.all([api.get('/users'), api.get('/permissions')])
    setUsers(u.data)
    setPerms(p.data)
  }

  useEffect(() => {
    load()
  }, [])

  const handleCreateUser = async (e) => {
    e.preventDefault()
    await api.post('/users', form)
    setShowAdd(false)
    setForm({ name: '', email: '', phone: '', password: '', role: 'recruiter' })
    load()
  }

  const toggleStatus = async (u) => {
    await api.put(`/users/${u.user_id}`, { status: u.status === 'active' ? 'inactive' : 'active' })
    load()
  }

  const handleResetPassword = async (u) => {
    const np = window.prompt(`Enter new password for ${u.name}:`)
    if (!np) return
    await api.post(`/users/${u.user_id}/reset-password`, { new_password: np })
    alert('Password updated!')
  }

  const togglePerm = async (p, key) => {
    const updated = { ...p, [key]: !p[key] }
    await api.put(`/permissions/${p.role}`, updated)
    load()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">User Management & Permissions</h1>
          <p className="text-sm text-slate-500">Manage internal team accounts and role-based access controls</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)} className="inline-flex items-center gap-1.5 px-4 py-2 bg-forest-600 text-white text-sm font-medium rounded-lg">
          <Plus className="w-4 h-4" /> Create User
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleCreateUser} className="bg-white border border-cream-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input required placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          <input required type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          <div className="flex gap-2">
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="flex-1 px-3 py-2 text-sm border rounded-lg bg-white">
              <option value="admin">Admin</option>
              <option value="recruiter">Recruiter / HR</option>
              <option value="resource_manager">Resource Manager / BD</option>
            </select>
            <button type="submit" className="px-4 py-2 bg-forest-600 text-white text-sm rounded-lg">Save</button>
          </div>
        </form>
      )}

      {/* Users Table */}
      <div className="bg-white border border-cream-200 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-cream-100 border-b text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.user_id}>
                <td className="px-4 py-3 font-medium text-slate-800">{u.name}</td>
                <td className="px-4 py-3 text-slate-600">{u.email}</td>
                <td className="px-4 py-3 capitalize">{u.role.replace('_', ' ')}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${u.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                    {u.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button onClick={() => handleResetPassword(u)} className="text-xs text-forest-600 hover:underline inline-flex items-center gap-1">
                    <KeyRound className="w-3.5 h-3.5" /> Reset Password
                  </button>
                  <button onClick={() => toggleStatus(u)} className="text-xs text-slate-600 hover:underline">
                    {u.status === 'active' ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Role Permissions Matrix */}
      <div className="bg-white border border-cream-200 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-forest-600" />
          <h2 className="text-base font-semibold text-slate-800">Role Permissions Control</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-cream-100 border-b text-xs text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-2">Role</th>
                <th className="px-4 py-2">View Salary Info</th>
                <th className="px-4 py-2">Download Resumes</th>
                <th className="px-4 py-2">Modify Candidates</th>
                <th className="px-4 py-2">Export Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {perms.map((p) => (
                <tr key={p.role}>
                  <td className="px-4 py-2.5 font-medium capitalize">{p.role.replace('_', ' ')}</td>
                  <td className="px-4 py-2.5"><input type="checkbox" disabled={p.role === 'admin'} checked={p.can_view_salary} onChange={() => togglePerm(p, 'can_view_salary')} /></td>
                  <td className="px-4 py-2.5"><input type="checkbox" disabled={p.role === 'admin'} checked={p.can_download_resume} onChange={() => togglePerm(p, 'can_download_resume')} /></td>
                  <td className="px-4 py-2.5"><input type="checkbox" disabled={p.role === 'admin'} checked={p.can_modify_candidates} onChange={() => togglePerm(p, 'can_modify_candidates')} /></td>
                  <td className="px-4 py-2.5"><input type="checkbox" disabled={p.role === 'admin'} checked={p.can_export_data} onChange={() => togglePerm(p, 'can_export_data')} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
