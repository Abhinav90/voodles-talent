import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookmarkCheck, Download, Plus, Sparkles, Trash2 } from 'lucide-react'
import api from '../api/client'
import AvailabilityBadge from '../components/AvailabilityBadge'

export default function RequirementsPage() {
  const [reqs, setReqs] = useState([])
  const [selectedReq, setSelectedReq] = useState(null)
  const [matches, setMatches] = useState([])
  const [shortlist, setShortlist] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({
    client_name: '',
    job_title: '',
    required_skills: '',
    min_experience: 2,
    max_experience: 6,
    location: '',
    employment_type: 'Full-time',
    budget: '',
    required_resources: 1,
    preferred_availability: '',
    description: '',
    status: 'Active',
  })

  const loadReqs = async () => {
    const res = await api.get('/requirements')
    setReqs(res.data)
    if (res.data.length > 0 && !selectedReq) {
      selectReq(res.data[0])
    }
  }

  const selectReq = async (r) => {
    setSelectedReq(r)
    setMatches([])
    const sl = await api.get(`/requirements/${r.requirement_id}/shortlist`)
    setShortlist(sl.data)
  }

  useEffect(() => {
    loadReqs()
  }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    await api.post('/requirements', {
      ...form,
      min_experience: Number(form.min_experience) || 0,
      max_experience: form.max_experience ? Number(form.max_experience) : null,
      budget: form.budget ? Number(form.budget) : null,
      required_resources: Number(form.required_resources) || 1,
    })
    setShowForm(false)
    loadReqs()
  }

  const handleFindMatches = async () => {
    if (!selectedReq) return
    const res = await api.get(`/requirements/${selectedReq.requirement_id}/match`)
    setMatches(res.data.matches)
    setSelectedIds([])
  }

  const handleShortlistSelected = async () => {
    if (!selectedReq || selectedIds.length === 0) return
    await api.post(`/requirements/${selectedReq.requirement_id}/shortlist`, { candidate_ids: selectedIds })
    selectReq(selectedReq)
    handleFindMatches()
    loadReqs()
  }

  const handleRemoveShortlist = async (cid) => {
    await api.delete(`/requirements/${selectedReq.requirement_id}/shortlist/${cid}`)
    selectReq(selectedReq)
    loadReqs()
  }

  const handleExportShortlist = async (fmt) => {
    const res = await api.get(`/export/candidates?format=${fmt}&requirement_id=${selectedReq.requirement_id}`, { responseType: 'blob' })
    const url = window.URL.createObjectURL(new Blob([res.data]))
    const a = document.createElement('a')
    a.href = url
    a.download = `${selectedReq.requirement_code}_shortlist.${fmt}`
    a.click()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Requirement Matching & Shortlisting</h1>
          <p className="text-sm text-slate-500">Connect client resource requirements with the candidate repository</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-forest-600 hover:bg-forest-700 text-white text-sm font-medium rounded-lg"
        >
          <Plus className="w-4 h-4" /> New Requirement
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-white border border-cream-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <input required placeholder="Client / Company Name *" value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          <input required placeholder="Job Title *" value={form.job_title} onChange={(e) => setForm({ ...form, job_title: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          <input required placeholder="Required Skills (comma-separated) *" value={form.required_skills} onChange={(e) => setForm({ ...form, required_skills: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          <input type="number" placeholder="Min Exp (yrs)" value={form.min_experience} onChange={(e) => setForm({ ...form, min_experience: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          <input type="number" placeholder="Max Exp (yrs)" value={form.max_experience} onChange={(e) => setForm({ ...form, max_experience: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          <input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          <input type="number" placeholder="Budget / Max CTC (LPA)" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          <select value={form.preferred_availability} onChange={(e) => setForm({ ...form, preferred_availability: e.target.value })} className="px-3 py-2 text-sm border rounded-lg bg-white">
            <option value="">Any Availability</option>
            <option value="Immediately Available">Immediately Available</option>
            <option value="Open to Work">Open to Work</option>
            <option value="Serving Notice Period">Serving Notice Period</option>
          </select>
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="px-3 py-2 text-sm border rounded-lg bg-white">
            <option value="Draft">Draft</option>
            <option value="Active">Active</option>
            <option value="On Hold">On Hold</option>
            <option value="Closed">Closed</option>
          </select>
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm bg-forest-600 text-white rounded-lg">Save Requirement</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left List */}
        <div className="space-y-3">
          {reqs.map((r) => (
            <div
              key={r.requirement_id}
              onClick={() => selectReq(r)}
              className={`p-4 rounded-xl border cursor-pointer transition-all ${
                selectedReq?.requirement_id === r.requirement_id
                  ? 'bg-forest-50 border-forest-400'
                  : 'bg-white border-cream-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-slate-500">{r.requirement_code}</span>
                <span className="px-2 py-0.5 text-xs rounded-full bg-slate-100 text-slate-700 font-medium">{r.status}</span>
              </div>
              <h3 className="font-semibold text-slate-900 mt-1">{r.job_title}</h3>
              <p className="text-xs text-slate-500">{r.client_name} • {r.location || 'Any Location'} • {r.shortlist_count} shortlisted</p>
              <p className="text-xs text-forest-700 mt-1">{r.required_skills}</p>
            </div>
          ))}
        </div>

        {/* Right Workspace */}
        <div className="lg:col-span-2 space-y-6">
          {selectedReq ? (
            <>
              <div className="bg-white border border-cream-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{selectedReq.job_title} — {selectedReq.client_name}</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Skills: {selectedReq.required_skills} • Exp: {selectedReq.min_experience ?? 0}–{selectedReq.max_experience ?? '+'} yrs • Budget: {selectedReq.budget ? `${selectedReq.budget} LPA` : 'Flexible'}
                  </p>
                </div>
                <button
                  onClick={handleFindMatches}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-forest-600 hover:bg-forest-700 text-white text-sm font-medium rounded-lg shrink-0"
                >
                  <Sparkles className="w-4 h-4" /> Find Matching Candidates
                </button>
              </div>

              {matches.length > 0 && (
                <div className="bg-white border border-cream-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-800">Matching Candidates ({matches.length})</h3>
                    {selectedIds.length > 0 && (
                      <button
                        onClick={handleShortlistSelected}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-xs font-medium rounded-lg"
                      >
                        <BookmarkCheck className="w-3.5 h-3.5" /> Add {selectedIds.length} to Shortlist
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-slate-100">
                    {matches.map((m) => (
                      <div key={m.candidate_id} className="py-3 flex items-center justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            disabled={m.is_shortlisted}
                            checked={selectedIds.includes(m.candidate_id) || m.is_shortlisted}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                prev.includes(m.candidate_id) ? prev.filter((x) => x !== m.candidate_id) : [...prev, m.candidate_id]
                              )
                            }
                            className="mt-1"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <Link to={`/candidates/${m.candidate_id}`} className="font-medium text-forest-600 hover:underline text-sm">
                                {m.full_name}
                              </Link>
                              <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-full text-xs font-semibold">
                                {m.relevance_score}%
                              </span>
                              <AvailabilityBadge status={m.availability_status} />
                            </div>
                            <p className="text-xs text-slate-500">
                              {m.current_job_title} • {m.total_experience} yrs • {m.primary_skills.join(', ')}
                            </p>
                          </div>
                        </div>
                        {m.is_shortlisted && <span className="text-xs text-emerald-600 font-medium">Shortlisted</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Shortlist */}
              <div className="bg-white border border-cream-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-800">Shortlisted Candidates ({shortlist.length})</h3>
                  {shortlist.length > 0 && (
                    <button
                      onClick={() => handleExportShortlist('xlsx')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium hover:bg-cream-100"
                    >
                      <Download className="w-3.5 h-3.5" /> Export Shortlist
                    </button>
                  )}
                </div>
                {shortlist.length === 0 ? (
                  <p className="text-xs text-slate-400">No candidates shortlisted for this requirement yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {shortlist.map((s) => (
                      <div key={s.shortlist_id} className="py-2.5 flex items-center justify-between">
                        <div>
                          <Link to={`/candidates/${s.candidate.candidate_id}`} className="text-sm font-medium text-forest-600 hover:underline">
                            {s.candidate.full_name}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {s.candidate.current_job_title} • {s.candidate.total_experience} yrs • {s.candidate.availability_status}
                          </p>
                        </div>
                        <button
                          onClick={() => handleRemoveShortlist(s.candidate.candidate_id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-slate-400 bg-white rounded-xl border border-cream-200">
              Select or create a requirement to start matching candidates.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
