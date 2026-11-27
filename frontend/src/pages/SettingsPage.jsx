import React, { useState } from 'react'
import { Merge } from 'lucide-react'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'

export default function SettingsPage() {
  const { user } = useAuth()
  const [mergeIds, setMergeIds] = useState({ primary_candidate_id: '', duplicate_candidate_id: '' })
  const [msg, setMsg] = useState('')

  const handleMerge = async (e) => {
    e.preventDefault()
    setMsg('')
    try {
      const res = await api.post('/candidates/merge', {
        primary_candidate_id: Number(mergeIds.primary_candidate_id),
        duplicate_candidate_id: Number(mergeIds.duplicate_candidate_id),
      })
      setMsg(res.data.message)
      setMergeIds({ primary_candidate_id: '', duplicate_candidate_id: '' })
    } catch (err) {
      setMsg(err.response?.data?.detail || 'Merge failed')
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings & Data Governance</h1>
        <p className="text-sm text-slate-500">Account profile, security, and duplicate record controls</p>
      </div>

      <div className="bg-white border border-cream-200 rounded-xl p-5 space-y-2 text-sm">
        <h2 className="font-semibold text-slate-800">Current Session</h2>
        <p><span className="text-slate-500">Name:</span> {user?.name}</p>
        <p><span className="text-slate-500">Email:</span> {user?.email}</p>
        <p className="capitalize"><span className="text-slate-500">Role:</span> {user?.role?.replace('_', ' ')}</p>
      </div>

      {user?.role === 'admin' && (
        <div className="bg-white border border-cream-200 rounded-xl p-5 space-y-4">
          <h2 className="font-semibold text-slate-800">Admin Duplicate Candidate Merge</h2>
          <p className="text-xs text-slate-500">
            Manually merge a duplicate candidate record into a primary candidate record (archives the duplicate).
          </p>
          <form onSubmit={handleMerge} className="flex flex-wrap gap-3">
            <input
              type="number"
              required
              placeholder="Primary Candidate ID (numeric)"
              value={mergeIds.primary_candidate_id}
              onChange={(e) => setMergeIds({ ...mergeIds, primary_candidate_id: e.target.value })}
              className="px-3 py-2 text-sm border rounded-lg"
            />
            <input
              type="number"
              required
              placeholder="Duplicate Candidate ID (numeric)"
              value={mergeIds.duplicate_candidate_id}
              onChange={(e) => setMergeIds({ ...mergeIds, duplicate_candidate_id: e.target.value })}
              className="px-3 py-2 text-sm border rounded-lg"
            />
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800 text-white text-sm rounded-lg">
              <Merge className="w-4 h-4" /> Merge Records
            </button>
          </form>
          {msg && <p className="text-xs font-medium text-forest-700">{msg}</p>}
        </div>
      )}
    </div>
  )
}
