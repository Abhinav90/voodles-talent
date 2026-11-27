import React, { useEffect, useState } from 'react'
import { Merge, Plus } from 'lucide-react'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'

export default function CategoriesSkillsPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'

  const [categories, setCategories] = useState([])
  const [skills, setSkills] = useState([])
  const [roles, setRoles] = useState([])

  const [newSkill, setNewSkill] = useState({ skill_name: '', category_id: '' })
  const [mergeForm, setMergeForm] = useState({ source_skill_id: '', target_skill_id: '' })
  const [newRole, setNewRole] = useState({ role_name: '', category_id: '', skill_ids: [] })

  const load = async () => {
    const [c, s, r] = await Promise.all([api.get('/categories'), api.get('/skills'), api.get('/job-roles')])
    setCategories(c.data)
    setSkills(s.data)
    setRoles(r.data)
  }

  useEffect(() => {
    load()
  }, [])

  const handleAddSkill = async (e) => {
    e.preventDefault()
    if (!newSkill.skill_name.trim()) return
    await api.post('/skills', {
      skill_name: newSkill.skill_name,
      category_id: newSkill.category_id ? Number(newSkill.category_id) : null,
    })
    setNewSkill({ skill_name: '', category_id: '' })
    load()
  }

  const handleMergeSkills = async (e) => {
    e.preventDefault()
    if (!mergeForm.source_skill_id || !mergeForm.target_skill_id) return
    await api.post('/skills/merge', {
      source_skill_id: Number(mergeForm.source_skill_id),
      target_skill_id: Number(mergeForm.target_skill_id),
    })
    setMergeForm({ source_skill_id: '', target_skill_id: '' })
    load()
  }

  const handleCreateRole = async (e) => {
    e.preventDefault()
    await api.post('/job-roles', {
      role_name: newRole.role_name,
      category_id: newRole.category_id ? Number(newRole.category_id) : null,
      skill_ids: newRole.skill_ids,
    })
    setNewRole({ role_name: '', category_id: '', skill_ids: [] })
    load()
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Categories & Skills Management</h1>
        <p className="text-sm text-slate-500">Centralized master list of technical categories, job roles, and skills</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Categories */}
        <div className="bg-white border border-cream-200 rounded-xl p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-800">Main Categories ({categories.length})</h2>
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {categories.map((c) => (
              <div key={c.category_id} className="py-2">
                <div className="text-sm font-medium text-slate-800">{c.category_name}</div>
                <div className="text-xs text-slate-500">{c.description}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Skills + Merge */}
        <div className="bg-white border border-cream-200 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-800">Skills Master List ({skills.length})</h2>
          <form onSubmit={handleAddSkill} className="flex gap-2">
            <input
              placeholder="New skill name..."
              value={newSkill.skill_name}
              onChange={(e) => setNewSkill({ ...newSkill, skill_name: e.target.value })}
              className="flex-1 px-3 py-1.5 text-sm border rounded-lg"
            />
            <select
              value={newSkill.category_id}
              onChange={(e) => setNewSkill({ ...newSkill, category_id: e.target.value })}
              className="px-3 py-1.5 text-sm border rounded-lg bg-white"
            >
              <option value="">Category</option>
              {categories.map((c) => (
                <option key={c.category_id} value={c.category_id}>{c.category_name}</option>
              ))}
            </select>
            <button type="submit" className="px-3 py-1.5 bg-forest-600 text-white text-sm rounded-lg inline-flex items-center gap-1">
              <Plus className="w-4 h-4" /> Add
            </button>
          </form>

          {isAdmin && (
            <form onSubmit={handleMergeSkills} className="p-3 bg-cream-100 rounded-lg border border-cream-200 flex flex-wrap gap-2 items-center">
              <span className="text-xs font-semibold text-slate-600">Merge Duplicate:</span>
              <select value={mergeForm.source_skill_id} onChange={(e) => setMergeForm({ ...mergeForm, source_skill_id: e.target.value })} className="px-2 py-1 text-xs border rounded bg-white">
                <option value="">Source skill</option>
                {skills.map((s) => <option key={s.skill_id} value={s.skill_id}>{s.skill_name}</option>)}
              </select>
              <span className="text-xs text-slate-400">→</span>
              <select value={mergeForm.target_skill_id} onChange={(e) => setMergeForm({ ...mergeForm, target_skill_id: e.target.value })} className="px-2 py-1 text-xs border rounded bg-white">
                <option value="">Target skill</option>
                {skills.map((s) => <option key={s.skill_id} value={s.skill_id}>{s.skill_name}</option>)}
              </select>
              <button type="submit" className="px-2.5 py-1 bg-slate-800 text-white text-xs rounded inline-flex items-center gap-1">
                <Merge className="w-3 h-3" /> Merge
              </button>
            </form>
          )}

          <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
            {skills.map((s) => (
              <span key={s.skill_id} className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-md text-xs">
                {s.skill_name}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Job Roles */}
      <div className="bg-white border border-cream-200 rounded-xl p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-800">Job Roles & Mapped Skills ({roles.length})</h2>
        {isAdmin && (
          <form onSubmit={handleCreateRole} className="flex flex-wrap gap-2">
            <input
              required
              placeholder="New job role..."
              value={newRole.role_name}
              onChange={(e) => setNewRole({ ...newRole, role_name: e.target.value })}
              className="px-3 py-1.5 text-sm border rounded-lg"
            />
            <select
              value={newRole.category_id}
              onChange={(e) => setNewRole({ ...newRole, category_id: e.target.value })}
              className="px-3 py-1.5 text-sm border rounded-lg bg-white"
            >
              <option value="">Category</option>
              {categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
            </select>
            <button type="submit" className="px-4 py-1.5 bg-forest-600 text-white text-sm rounded-lg">Create Role</button>
          </form>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {roles.map((r) => (
            <div key={r.role_id} className="p-3.5 border border-cream-200 rounded-lg">
              <div className="font-semibold text-sm text-slate-800">{r.role_name}</div>
              <div className="text-xs text-slate-400 mb-2">{r.category_name || 'Uncategorized'}</div>
              <div className="flex flex-wrap gap-1">
                {r.skills.map((sk) => (
                  <span key={sk.skill_id} className="px-2 py-0.5 bg-forest-50 text-forest-700 rounded text-[11px]">
                    {sk.skill_name}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
