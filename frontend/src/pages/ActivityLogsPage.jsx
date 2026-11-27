import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/client'

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState([])
  const [actionFilter, setActionFilter] = useState('')

  useEffect(() => {
    const q = actionFilter ? `?action=${encodeURIComponent(actionFilter)}&limit=100` : '?limit=100'
    api.get(`/activity-logs${q}`).then((res) => setLogs(res.data))
  }, [actionFilter])

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Activity Logs</h1>
          <p className="text-sm text-slate-500">Audit trail of candidate, resume, availability, and user actions</p>
        </div>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Actions</option>
          <option value="Candidate Added">Candidate Added</option>
          <option value="Candidate Updated">Candidate Updated</option>
          <option value="Availability Changed">Availability Changed</option>
          <option value="Salary Information Updated">Salary Information Updated</option>
          <option value="Candidate Archived">Candidate Archived</option>
          <option value="Candidate Deleted">Candidate Deleted</option>
          <option value="User Created">User Created</option>
          <option value="Permission Changed">Permission Changed</option>
        </select>
      </div>

      <div className="bg-white border border-cream-200 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-cream-100 border-b text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Date & Time</th>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l) => (
              <tr key={l.activity_id}>
                <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                  {l.created_at ? new Date(l.created_at).toLocaleString() : '-'}
                </td>
                <td className="px-4 py-3 font-medium text-slate-800">{l.user_name}</td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 bg-forest-50 text-forest-700 rounded text-xs font-medium">{l.action}</span>
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {l.description}{' '}
                  {l.candidate_id && (
                    <Link to={`/candidates/${l.candidate_id}`} className="text-forest-600 text-xs hover:underline ml-1">
                      View Profile
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
