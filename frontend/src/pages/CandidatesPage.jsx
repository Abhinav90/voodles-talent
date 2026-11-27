import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Download,
  Edit,
  Eye,
  Filter,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react'
import api from '../api/client'
import AvailabilityBadge from '../components/AvailabilityBadge'
import { useAuth } from '../context/AuthContext'

const AVAILABILITY_OPTIONS = [
  'Immediately Available',
  'Open to Work',
  'Serving Notice Period',
  'Available Soon',
  'On Hold',
  'Not Looking',
  'Unverified',
]

export default function CandidatesPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const showSalary = user?.permissions?.can_view_salary
  const canModify = user?.permissions?.can_modify_candidates

  const [candidates, setCandidates] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 15
  const [loading, setLoading] = useState(true)
  const [showFilters, setShowFilters] = useState(false)

  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    job_role: '',
    skills: '',
    min_exp: '',
    max_exp: '',
    location: '',
    employment_type: '',
    availability: searchParams.get('availability') || '',
    max_expected_ctc: '',
    profile_filter: searchParams.get('profile_filter') || '',
    sort_by: 'updated_at',
    sort_dir: 'desc',
  })

  const fetchCandidates = async (p = page) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: p, page_size: pageSize, sort_by: filters.sort_by, sort_dir: filters.sort_dir })
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== '' && k !== 'sort_by' && k !== 'sort_dir') params.set(k, v)
      })
      const res = await api.get(`/candidates?${params.toString()}`)
      setCandidates(res.data.items)
      setTotal(res.data.total)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCandidates(1)
    setPage(1)
  }, [filters.availability, filters.profile_filter, filters.sort_by, filters.sort_dir])

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    setPage(1)
    fetchCandidates(1)
  }

  const clearFilters = () => {
    setFilters({
      search: '',
      job_role: '',
      skills: '',
      min_exp: '',
      max_exp: '',
      location: '',
      employment_type: '',
      availability: '',
      max_expected_ctc: '',
      profile_filter: '',
      sort_by: 'updated_at',
      sort_dir: 'desc',
    })
  }

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Permanently delete ${name}? Consider archiving instead.`)) return
    await api.delete(`/candidates/${id}`)
    fetchCandidates(page)
  }

  const handleExport = async (fmt) => {
    const params = new URLSearchParams({ format: fmt })
    if (filters.search) params.set('search', filters.search)
    if (filters.availability) params.set('availability', filters.availability)
    const res = await api.get(`/export/candidates?${params.toString()}`, { responseType: 'blob' })
    const url = window.URL.createObjectURL(new Blob([res.data]))
    const a = document.createElement('a')
    a.href = url
    a.download = `candidates_export.${fmt}`
    a.click()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Candidate Repository</h1>
          <p className="text-sm text-slate-500">{total} candidate profile(s) found</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user?.permissions?.can_export_data && (
            <>
              <button
                onClick={() => handleExport('csv')}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 hover:bg-cream-100 text-slate-700 text-sm font-medium rounded-lg"
              >
                <Download className="w-4 h-4" /> Export CSV
              </button>
              <button
                onClick={() => handleExport('xlsx')}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 hover:bg-cream-100 text-slate-700 text-sm font-medium rounded-lg"
              >
                <Download className="w-4 h-4" /> Export Excel
              </button>
            </>
          )}
          {canModify && (
            <button
              onClick={() => navigate('/candidates/new')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-forest-600 hover:bg-forest-700 text-white text-sm font-medium rounded-lg"
            >
              <UserPlus className="w-4 h-4" /> Add Candidate
            </button>
          )}
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white border border-cream-200 rounded-xl p-4 space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              placeholder="Search by name, email, phone, skill, job title, candidate ID, or location..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-forest-500"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg border ${
              showFilters ? 'bg-forest-50 border-forest-300 text-forest-700' : 'bg-white border-slate-300 text-slate-700 hover:bg-cream-100'
            }`}
          >
            <Filter className="w-4 h-4" /> Advanced Filters
          </button>
          <button
            type="submit"
            className="px-5 py-2 bg-forest-600 hover:bg-forest-700 text-white text-sm font-medium rounded-lg"
          >
            Search
          </button>
        </form>

        {showFilters && (
          <div className="pt-3 border-t border-cream-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              placeholder="Job Role (e.g. Java Developer)"
              value={filters.job_role}
              onChange={(e) => setFilters({ ...filters, job_role: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              placeholder="Skills (comma-separated: Java, AWS)"
              value={filters.skills}
              onChange={(e) => setFilters({ ...filters, skills: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <div className="flex gap-2">
              <input
                type="number"
                placeholder="Min Exp (yrs)"
                value={filters.min_exp}
                onChange={(e) => setFilters({ ...filters, min_exp: e.target.value })}
                className="w-1/2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="number"
                placeholder="Max Exp (yrs)"
                value={filters.max_exp}
                onChange={(e) => setFilters({ ...filters, max_exp: e.target.value })}
                className="w-1/2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <input
              placeholder="Location (e.g. Gurgaon)"
              value={filters.location}
              onChange={(e) => setFilters({ ...filters, location: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <select
              value={filters.availability}
              onChange={(e) => setFilters({ ...filters, availability: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All Availability Statuses</option>
              {AVAILABILITY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            <select
              value={filters.employment_type}
              onChange={(e) => setFilters({ ...filters, employment_type: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All Employment Types</option>
              <option value="Full-time">Full-time</option>
              <option value="Contract">Contract</option>
              <option value="Part-time">Part-time</option>
            </select>
            {showSalary && (
              <input
                type="number"
                placeholder="Max Expected CTC (LPA)"
                value={filters.max_expected_ctc}
                onChange={(e) => setFilters({ ...filters, max_expected_ctc: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            )}
            <select
              value={filters.profile_filter}
              onChange={(e) => setFilters({ ...filters, profile_filter: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All Profiles (Active)</option>
              <option value="recently_added">Recently Added (30d)</option>
              <option value="recently_updated">Recently Updated (30d)</option>
              <option value="complete">Complete Profiles</option>
              <option value="incomplete">Incomplete Profiles</option>
              <option value="unverified_availability">Needs Availability Confirmation</option>
              <option value="archived">Archived Profiles</option>
            </select>
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-3.5 h-3.5" /> Reset Filters
              </button>
              <button
                type="button"
                onClick={() => fetchCandidates(1)}
                className="px-4 py-1.5 text-xs font-medium bg-slate-800 text-white rounded-lg hover:bg-slate-900"
              >
                Apply Filters
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-white border border-cream-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-cream-100 border-b border-cream-200 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Candidate Name</th>
                <th className="px-4 py-3">Primary Role</th>
                <th className="px-4 py-3">Primary Skills</th>
                <th className="px-4 py-3">Exp</th>
                {showSalary && <th className="px-4 py-3">CTC (Cur / Exp)</th>}
                {showSalary && <th className="px-4 py-3">In-Hand (Cur / Exp)</th>}
                <th className="px-4 py-3">Availability</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-slate-500">
                    Loading candidates...
                  </td>
                </tr>
              ) : candidates.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-slate-500">
                    No matching candidates found.
                  </td>
                </tr>
              ) : (
                candidates.map((c) => (
                  <tr key={c.candidate_id} className="hover:bg-cream-100">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{c.candidate_code}</td>
                    <td className="px-4 py-3">
                      <Link to={`/candidates/${c.candidate_id}`} className="font-medium text-forest-600 hover:underline">
                        {c.full_name}
                      </Link>
                      <div className="text-xs text-slate-400">{c.email}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{c.current_job_title || c.target_job_role || '-'}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {c.primary_skills.slice(0, 3).map((s) => (
                          <span key={s} className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-xs">
                            {s}
                          </span>
                        ))}
                        {c.primary_skills.length > 3 && (
                          <span className="text-xs text-slate-400">+{c.primary_skills.length - 3}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{c.total_experience ?? 0} yrs</td>
                    {showSalary && (
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-700">
                        {c.current_ctc ?? '-'} / {c.expected_ctc ?? '-'} LPA
                      </td>
                    )}
                    {showSalary && (
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-700">
                        {c.current_in_hand ? `₹${c.current_in_hand.toLocaleString()}` : '-'} /{' '}
                        {c.expected_in_hand ? `₹${c.expected_in_hand.toLocaleString()}` : '-'}
                      </td>
                    )}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <AvailabilityBadge status={c.availability_status} needsVerification={c.needs_availability_verification} />
                    </td>
                    <td className="px-4 py-3 text-slate-600">{c.location || '-'}</td>
                    <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">
                      {c.updated_at ? new Date(c.updated_at).toLocaleDateString() : '-'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          to={`/candidates/${c.candidate_id}`}
                          className="p-1.5 text-slate-500 hover:text-forest-600 rounded"
                          title="View Profile"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        {canModify && (
                          <Link
                            to={`/candidates/${c.candidate_id}/edit`}
                            className="p-1.5 text-slate-500 hover:text-blue-600 rounded"
                            title="Edit Profile"
                          >
                            <Edit className="w-4 h-4" />
                          </Link>
                        )}
                        {user?.role === 'admin' && (
                          <button
                            onClick={() => handleDelete(c.candidate_id, c.full_name)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 rounded"
                            title="Delete (Admin)"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-cream-200 flex items-center justify-between text-sm text-slate-600">
          <span>
            Showing page {page} of {Math.max(1, Math.ceil(total / pageSize))} ({total} total)
          </span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => {
                const np = page - 1
                setPage(np)
                fetchCandidates(np)
              }}
              className="px-3 py-1 border border-slate-300 rounded-md disabled:opacity-40 hover:bg-cream-100"
            >
              Previous
            </button>
            <button
              disabled={page * pageSize >= total}
              onClick={() => {
                const np = page + 1
                setPage(np)
                fetchCandidates(np)
              }}
              className="px-3 py-1 border border-slate-300 rounded-md disabled:opacity-40 hover:bg-cream-100"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
