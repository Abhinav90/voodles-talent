import React, { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BookmarkPlus, Download, GitCompare, Search, Sparkles, X } from 'lucide-react'
import api from '../api/client'
import AvailabilityBadge from '../components/AvailabilityBadge'
import { useAuth } from '../context/AuthContext'

const EXAMPLE_QUERIES = [
  'Find Java developers with 3-5 years of experience who are immediately available and expecting less than 12 LPA',
  'Find Python developers with Django and AWS',
  'Find DevOps engineers in Gurgaon',
  'Find AI/ML engineers with 2-5 years of experience',
]

export default function SearchWorkspacePage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [parsed, setParsed] = useState(null)
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [compareIds, setCompareIds] = useState([])
  const [showCompare, setShowCompare] = useState(false)
  const [requirements, setRequirements] = useState([])
  const [shortlistTarget, setShortlistTarget] = useState(null)

  const runSearch = async (qStr) => {
    if (!qStr.trim()) return
    setLoading(true)
    try {
      const res = await api.get(`/search/natural?q=${encodeURIComponent(qStr.trim())}`)
      setParsed(res.data.parsed_query)
      setResults(res.data.results)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    api.get('/requirements?status=Active').then((res) => setRequirements(res.data)).catch(() => {})
    const initQ = searchParams.get('q')
    if (initQ) runSearch(initQ)
  }, [])

  const toggleCompare = (id) => {
    setCompareIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev))
  }

  const handleShortlist = async (reqId, candId) => {
    await api.post(`/requirements/${reqId}/shortlist`, { candidate_ids: [candId] })
    setShortlistTarget(null)
    alert('Candidate added to shortlist!')
  }

  const compareList = results.filter((r) => compareIds.includes(r.candidate_id))
  const showSalary = user?.permissions?.can_view_salary

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Candidate Search Workspace</h1>
        <p className="text-sm text-slate-500">Enter a natural-language requirement to find and rank matching candidates within seconds</p>
      </div>

      {/* Search Box */}
      <div className="bg-white border border-cream-200 rounded-xl p-5 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            runSearch(query)
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by role, skills, experience, salary, or candidate name..."
              className="w-full pl-11 pr-4 py-3 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-forest-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 bg-forest-600 hover:bg-forest-700 text-white text-sm font-medium rounded-xl"
          >
            {loading ? 'Searching...' : 'Find Candidates'}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400">Try:</span>
          {EXAMPLE_QUERIES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setQuery(ex)
                runSearch(ex)
              }}
              className="text-xs px-2.5 py-1 bg-slate-100 hover:bg-forest-50 hover:text-forest-700 text-slate-600 rounded-full transition-colors"
            >
              {ex}
            </button>
          ))}
        </div>

        {/* Interpreted Parameters */}
        {parsed && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-forest-700">
              <Sparkles className="w-3.5 h-3.5" /> Interpreted Filters:
            </span>
            {parsed.role && <Chip label={`Role: ${parsed.role}`} />}
            {parsed.skills?.length > 0 && <Chip label={`Skills: ${parsed.skills.join(', ')}`} />}
            {(parsed.min_experience !== null || parsed.max_experience !== null) && (
              <Chip label={`Exp: ${parsed.min_experience ?? 0}–${parsed.max_experience ?? '+'} yrs`} />
            )}
            {parsed.availability && <Chip label={`Availability: ${parsed.availability}`} />}
            {parsed.max_expected_ctc !== null && <Chip label={`Max CTC: ₹${parsed.max_expected_ctc} LPA`} />}
            {parsed.location && <Chip label={`Location: ${parsed.location}`} />}
          </div>
        )}
      </div>

      {/* Compare Bar */}
      {compareIds.length > 0 && (
        <div className="bg-forest-600 text-white px-4 py-3 rounded-xl flex items-center justify-between">
          <span className="text-sm font-medium">{compareIds.length} candidate(s) selected for comparison</span>
          <div className="flex gap-2">
            <button onClick={() => setCompareIds([])} className="px-3 py-1 text-xs bg-forest-500 rounded-lg hover:bg-forest-400">
              Clear
            </button>
            <button
              onClick={() => setShowCompare(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1 text-xs font-semibold bg-white text-forest-700 rounded-lg"
            >
              <GitCompare className="w-3.5 h-3.5" /> Compare Candidates
            </button>
          </div>
        </div>
      )}

      {/* Results */}
      <div className="space-y-3">
        {results.map((c) => (
          <div key={c.candidate_id} className="bg-white border border-cream-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <Link to={`/candidates/${c.candidate_id}`} className="text-lg font-semibold text-forest-600 hover:underline">
                  {c.full_name}
                </Link>
                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-semibold">
                  {c.relevance_score}% Match
                </span>
                <AvailabilityBadge status={c.availability_status} needsVerification={c.needs_availability_verification} />
              </div>
              <p className="text-sm text-slate-600">
                {c.current_job_title || '-'} • {c.total_experience ?? 0} yrs exp • {c.location || 'Location N/A'}
                {showSalary && (
                  <span className="ml-2 text-slate-500">
                    • CTC: {c.current_ctc ?? '-'} / Exp: {c.expected_ctc ?? '-'} LPA
                  </span>
                )}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {c.primary_skills?.map((s) => (
                  <span key={s} className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-xs">{s}</span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium cursor-pointer hover:bg-cream-100">
                <input type="checkbox" checked={compareIds.includes(c.candidate_id)} onChange={() => toggleCompare(c.candidate_id)} />
                Compare
              </label>
              <button
                onClick={() => setShortlistTarget(c.candidate_id)}
                className="inline-flex items-center gap-1 px-3 py-1.5 border border-forest-200 bg-forest-50 text-forest-700 rounded-lg text-xs font-medium hover:bg-forest-100"
              >
                <BookmarkPlus className="w-3.5 h-3.5" /> Add to Shortlist
              </button>
              <Link
                to={`/candidates/${c.candidate_id}`}
                className="px-3 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-medium hover:bg-slate-900"
              >
                View Profile
              </Link>
            </div>
          </div>
        ))}
      </div>

      {/* Shortlist Modal */}
      {shortlistTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Select Requirement</h3>
              <button onClick={() => setShortlistTarget(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {requirements.map((r) => (
                <button
                  key={r.requirement_id}
                  onClick={() => handleShortlist(r.requirement_id, shortlistTarget)}
                  className="w-full text-left p-3 border border-cream-200 rounded-lg hover:border-forest-400 hover:bg-forest-50"
                >
                  <div className="font-semibold text-sm text-slate-800">{r.job_title} ({r.requirement_code})</div>
                  <div className="text-xs text-slate-500">{r.client_name} • {r.required_skills}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Compare Modal */}
      {showCompare && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-4xl w-full p-6 space-y-4 overflow-x-auto">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-900">Compare Candidates</h3>
              <button onClick={() => setShowCompare(false)}><X className="w-5 h-5" /></button>
            </div>
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-cream-200">
                  <th className="py-2 pr-4 text-slate-500">Attribute</th>
                  {compareList.map((c) => (
                    <th key={c.candidate_id} className="py-2 px-3 font-semibold text-forest-700">{c.full_name}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr><td className="py-2 pr-4 text-slate-500">Role</td>{compareList.map((c) => <td key={c.candidate_id} className="py-2 px-3">{c.current_job_title || '-'}</td>)}</tr>
                <tr><td className="py-2 pr-4 text-slate-500">Experience</td>{compareList.map((c) => <td key={c.candidate_id} className="py-2 px-3">{c.total_experience} yrs</td>)}</tr>
                <tr><td className="py-2 pr-4 text-slate-500">Availability</td>{compareList.map((c) => <td key={c.candidate_id} className="py-2 px-3">{c.availability_status}</td>)}</tr>
                {showSalary && <tr><td className="py-2 pr-4 text-slate-500">Expected CTC</td>{compareList.map((c) => <td key={c.candidate_id} className="py-2 px-3">{c.expected_ctc ?? '-'} LPA</td>)}</tr>}
                <tr><td className="py-2 pr-4 text-slate-500">Location</td>{compareList.map((c) => <td key={c.candidate_id} className="py-2 px-3">{c.location || '-'}</td>)}</tr>
                <tr><td className="py-2 pr-4 text-slate-500">Primary Skills</td>{compareList.map((c) => <td key={c.candidate_id} className="py-2 px-3 text-xs">{c.primary_skills.join(', ')}</td>)}</tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

function Chip({ label }) {
  return <span className="px-2.5 py-0.5 bg-forest-50 text-forest-700 border border-forest-200 rounded-full font-medium">{label}</span>
}
