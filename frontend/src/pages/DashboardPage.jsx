import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Clock,
  FileUp,
  RefreshCw,
  Search,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'

const COLORS = ['#1f513b', '#2d6a4f', '#52b788', '#b08968', '#d4a373', '#40916c', '#74c69d']

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [stats, setStats] = useState(null)
  const [analytics, setAnalytics] = useState(null)
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get('/dashboard/stats'),
      api.get('/dashboard/analytics'),
      api.get('/activity-logs?limit=8'),
    ])
      .then(([s, a, l]) => {
        setStats(s.data)
        setAnalytics(a.data)
        setLogs(l.data)
      })
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading dashboard overview...</div>
  }

  const statCards = [
    { label: 'Total Candidates', value: stats?.total_candidates ?? 0, icon: Users, color: 'text-forest-600 bg-forest-50', to: '/candidates' },
    { label: 'Active (Open to Work)', value: stats?.active_candidates ?? 0, icon: UserCheck, color: 'text-blue-600 bg-blue-50', to: '/candidates?availability=Open to Work' },
    { label: 'Immediately Available', value: stats?.available_candidates ?? 0, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50', to: '/candidates?availability=Immediately Available' },
    { label: 'Serving Notice Period', value: stats?.notice_period ?? 0, icon: Clock, color: 'text-amber-600 bg-amber-50', to: '/candidates?availability=Serving Notice Period' },
    { label: 'Not Looking', value: stats?.not_looking ?? 0, icon: UserX, color: 'text-rose-600 bg-rose-50', to: '/candidates?availability=Not Looking' },
    { label: 'Recently Added (30d)', value: stats?.recently_added ?? 0, icon: UserPlus, color: 'text-cyan-600 bg-cyan-50', to: '/candidates?profile_filter=recently_added' },
    { label: 'Profiles Updated (30d)', value: stats?.profiles_updated ?? 0, icon: RefreshCw, color: 'text-violet-600 bg-violet-50', to: '/candidates?profile_filter=recently_updated' },
    { label: 'Incomplete Profiles', value: stats?.incomplete_profiles ?? 0, icon: AlertCircle, color: 'text-orange-600 bg-orange-50', to: '/candidates?profile_filter=incomplete' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard Overview</h1>
          <p className="text-sm text-slate-500">Quick overview of the entire talent repository and recent activity</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user?.permissions?.can_modify_candidates && (
            <>
              <button
                onClick={() => navigate('/candidates/new')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-forest-600 hover:bg-forest-700 text-white text-sm font-medium rounded-lg"
              >
                <UserPlus className="w-4 h-4" /> Add Candidate
              </button>
              <button
                onClick={() => navigate('/resumes')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-cream-100 text-slate-700 text-sm font-medium rounded-lg"
              >
                <FileUp className="w-4 h-4" /> Upload Resume
              </button>
            </>
          )}
          <button
            onClick={() => navigate('/search')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-cream-100 text-slate-700 text-sm font-medium rounded-lg"
          >
            <Search className="w-4 h-4" /> Search Candidates
          </button>
          <button
            onClick={() => navigate('/requirements')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-cream-100 text-slate-700 text-sm font-medium rounded-lg"
          >
            <Briefcase className="w-4 h-4" /> Create Requirement
          </button>
          <button
            onClick={() => navigate('/candidates')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium rounded-lg"
          >
            View All Candidates
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((c) => {
          const Icon = c.icon
          return (
            <Link
              key={c.label}
              to={c.to}
              className="bg-white border border-cream-200 rounded-xl p-4 hover:border-forest-300 hover:shadow-sm transition-all flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">{c.label}</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{c.value}</p>
              </div>
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${c.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </Link>
          )
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-cream-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-800 mb-4">Candidates by Availability Status</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={analytics?.by_availability || []} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={85} label>
                  {(analytics?.by_availability || []).map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-cream-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-800 mb-4">Candidates by Experience Range</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.by_experience || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#1f513b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-cream-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-800 mb-4">Candidates by Technical Category</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.by_category || []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2d6a4f" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-cream-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-800 mb-4">Candidates by Location</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.by_location || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#b08968" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Activity & Shortlists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-cream-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-800">Recent Activity</h2>
            <Link to="/activity-logs" className="text-xs font-medium text-forest-600 hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {logs.map((l) => (
              <div key={l.activity_id} className="py-2.5 flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-forest-600">{l.action}</span>
                  <p className="text-sm text-slate-700">{l.description}</p>
                  <p className="text-xs text-slate-400">by {l.user_name}</p>
                </div>
                <span className="text-xs text-slate-400 whitespace-nowrap">
                  {l.created_at ? new Date(l.created_at).toLocaleDateString() : ''}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-cream-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-800">Recent Shortlists</h2>
            <Link to="/requirements" className="text-xs font-medium text-forest-600 hover:underline">
              Go to Requirements
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {(analytics?.recent_shortlists || []).length === 0 ? (
              <p className="text-sm text-slate-400 py-4">No shortlists created yet.</p>
            ) : (
              analytics.recent_shortlists.map((s) => (
                <div key={s.shortlist_id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <Link to={`/candidates/${s.candidate_id}`} className="text-sm font-medium text-slate-800 hover:text-forest-600">
                      {s.candidate_name}
                    </Link>
                    <p className="text-xs text-slate-500">
                      Shortlisted for {s.requirement_title} ({s.client_name})
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    {s.created_at ? new Date(s.created_at).toLocaleDateString() : ''}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
