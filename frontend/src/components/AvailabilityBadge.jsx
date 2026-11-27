import React from 'react'
import { AlertTriangle } from 'lucide-react'

const STATUS_STYLES = {
  'Immediately Available': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Open to Work': 'bg-blue-50 text-blue-700 border-blue-200',
  'Serving Notice Period': 'bg-amber-50 text-amber-700 border-amber-200',
  'Available Soon': 'bg-cyan-50 text-cyan-700 border-cyan-200',
  'On Hold': 'bg-slate-100 text-slate-700 border-slate-300',
  'Not Looking': 'bg-rose-50 text-rose-700 border-rose-200',
  Unverified: 'bg-orange-50 text-orange-700 border-orange-200',
}

export default function AvailabilityBadge({ status, needsVerification }) {
  const cls = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-cream-200'
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
        {status}
      </span>
      {needsVerification && (
        <span
          title="Availability not verified recently — confirmation needed"
          className="inline-flex items-center text-amber-600"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
        </span>
      )}
    </span>
  )
}
