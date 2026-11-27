import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Archive,
  Calendar,
  Download,
  Edit,
  ExternalLink,
  MessageSquarePlus,
  Trash2,
} from 'lucide-react'
import api from '../api/client'
import AvailabilityBadge from '../components/AvailabilityBadge'
import { useAuth } from '../context/AuthContext'

export default function CandidateDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [cand, setCand] = useState(null)
  const [loading, setLoading] = useState(true)
  const [noteText, setNoteText] = useState('')
  const [showAvailModal, setShowAvailModal] = useState(false)
  const [availForm, setAvailForm] = useState({
    availability_status: 'Open to Work',
    notice_period: '',
    available_from: '',
    next_follow_up_date: '',
    availability_remarks: '',
    confirm_availability: true,
  })

  const load = () => {
    setLoading(true)
    api
      .get(`/candidates/${id}`)
      .then((res) => {
        setCand(res.data)
        setAvailForm({
          availability_status: res.data.availability_status || 'Open to Work',
          notice_period: res.data.notice_period || '',
          available_from: res.data.available_from || '',
          next_follow_up_date: res.data.next_follow_up_date || '',
          availability_remarks: res.data.availability_remarks || '',
          confirm_availability: true,
        })
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [id])

  const handleAddNote = async (e) => {
    e.preventDefault()
    if (!noteText.trim()) return
    await api.post(`/candidates/${id}/notes`, { note: noteText })
    setNoteText('')
    load()
  }

  const handleAvailabilitySave = async (e) => {
    e.preventDefault()
    await api.patch(`/candidates/${id}/availability`, {
      ...availForm,
      available_from: availForm.available_from || null,
      next_follow_up_date: availForm.next_follow_up_date || null,
    })
    setShowAvailModal(false)
    load()
  }

  const handleDownloadResume = async () => {
    const res = await api.get(`/candidates/${id}/resume`, { responseType: 'blob' })
    const url = window.URL.createObjectURL(new Blob([res.data]))
    const a = document.createElement('a')
    a.href = url
    a.download = cand.resume_original_name || `${cand.candidate_code}_resume.pdf`
    a.click()
  }

  const handleArchive = async () => {
    if (!window.confirm('Archive this candidate profile?')) return
    await api.post(`/candidates/${id}/archive`)
    navigate('/candidates')
  }

  const handleDelete = async () => {
    if (!window.confirm('Permanently delete this candidate? This cannot be undone.')) return
    await api.delete(`/candidates/${id}`)
    navigate('/candidates')
  }

  if (loading) return <div className="p-8 text-center text-slate-500">Loading candidate profile...</div>
  if (!cand) return <div className="p-8 text-center text-rose-500">Candidate not found.</div>

  const showSalary = user?.permissions?.can_view_salary && !cand.salary_restricted
  const canModify = user?.permissions?.can_modify_candidates

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Profile Header */}
      <div className="bg-white border border-cream-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-xs">{cand.candidate_code}</span>
            <h1 className="text-2xl font-bold text-slate-900">{cand.full_name}</h1>
            <AvailabilityBadge status={cand.availability_status} needsVerification={cand.needs_availability_verification} />
          </div>
          <p className="text-sm text-slate-600">
            {cand.current_job_title || 'Role N/A'} {cand.current_company ? `at ${cand.current_company}` : ''} •{' '}
            {cand.total_experience ?? 0} yrs exp • {cand.location || 'Location N/A'}
          </p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {cand.primary_skills?.map((s) => (
              <span key={s} className="px-2.5 py-0.5 bg-forest-50 text-forest-700 rounded-md text-xs font-medium">
                {s}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {canModify && (
            <>
              <Link
                to={`/candidates/${id}/edit`}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 hover:bg-cream-100 text-slate-700 text-xs font-medium rounded-lg"
              >
                <Edit className="w-3.5 h-3.5" /> Edit Profile
              </Link>
              <button
                onClick={() => setShowAvailModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-forest-600 hover:bg-forest-700 text-white text-xs font-medium rounded-lg"
              >
                <Calendar className="w-3.5 h-3.5" /> Update Availability
              </button>
            </>
          )}
          {cand.resume_file_path && user?.permissions?.can_download_resume && (
            <button
              onClick={handleDownloadResume}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg"
            >
              <Download className="w-3.5 h-3.5" /> Download Resume
            </button>
          )}
          {canModify && cand.profile_status !== 'archived' && (
            <button
              onClick={handleArchive}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 hover:bg-cream-100 text-slate-700 text-xs font-medium rounded-lg"
            >
              <Archive className="w-3.5 h-3.5" /> Archive
            </button>
          )}
          {user?.role === 'admin' && (
            <button
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-medium rounded-lg"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          )}
        </div>
      </div>

      {/* Sections Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="1. Personal Details">
          <Field label="Email" value={cand.email} />
          <Field label="Phone" value={cand.phone} />
          <Field label="Alternate Phone" value={cand.alternate_phone} />
          <Field label="Current Location" value={cand.location} />
          <Field label="Preferred Location" value={cand.preferred_location} />
          <Field
            label="LinkedIn"
            value={
              cand.linkedin_url ? (
                <a href={cand.linkedin_url} target="_blank" rel="noreferrer" className="text-forest-600 inline-flex items-center gap-1 hover:underline">
                  Profile <ExternalLink className="w-3 h-3" />
                </a>
              ) : null
            }
          />
        </Card>

        <Card title="2. Professional Details">
          <Field label="Current Job Title" value={cand.current_job_title} />
          <Field label="Target Job Role" value={cand.target_job_role} />
          <Field label="Current Company" value={cand.current_company} />
          <Field label="Total / Relevant Exp" value={`${cand.total_experience ?? 0} yrs / ${cand.relevant_experience ?? 0} yrs`} />
          <Field label="Employment Type" value={cand.employment_type} />
          <Field label="Qualification" value={`${cand.highest_qualification || '-'} ${cand.graduation_year ? `(${cand.graduation_year})` : ''}`} />
          <Field label="Certifications" value={cand.certifications} />
        </Card>

        <Card title="3. Technical Skills">
          <div className="space-y-3">
            <div>
              <div className="text-xs font-medium text-slate-500 mb-1.5">Primary Skills</div>
              <div className="flex flex-wrap gap-1.5">
                {cand.primary_skills?.length ? cand.primary_skills.map((s) => (
                  <span key={s} className="px-2.5 py-1 bg-forest-50 text-forest-700 rounded-md text-xs font-medium">{s}</span>
                )) : <span className="text-xs text-slate-400">None</span>}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500 mb-1.5">Secondary Skills</div>
              <div className="flex flex-wrap gap-1.5">
                {cand.secondary_skills?.length ? cand.secondary_skills.map((s) => (
                  <span key={s} className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-md text-xs">{s}</span>
                )) : <span className="text-xs text-slate-400">None</span>}
              </div>
            </div>
          </div>
        </Card>

        <Card title="4. Compensation Details">
          {showSalary ? (
            <>
              <Field label="Current Annual CTC" value={cand.current_ctc ? `${cand.current_ctc} LPA (${cand.currency})` : '-'} />
              <Field label="Expected Annual CTC" value={cand.expected_ctc ? `${cand.expected_ctc} LPA (${cand.currency})` : '-'} />
              <Field label="Current Monthly In-Hand" value={cand.current_in_hand ? `₹${cand.current_in_hand.toLocaleString()}` : '-'} />
              <Field label="Expected Monthly In-Hand" value={cand.expected_in_hand ? `₹${cand.expected_in_hand.toLocaleString()}` : '-'} />
            </>
          ) : (
            <p className="text-sm text-slate-400">Salary information is restricted for your role.</p>
          )}
        </Card>

        <Card title="5. Availability & Verification">
          <Field label="Status" value={cand.availability_status} />
          <Field label="Notice Period" value={cand.notice_period} />
          <Field label="Available From" value={cand.available_from} />
          <Field label="Last Contacted" value={cand.last_contacted_date} />
          <Field label="Last Confirmed" value={cand.last_availability_confirmed_at ? new Date(cand.last_availability_confirmed_at).toLocaleDateString() : 'Not confirmed'} />
          <Field label="Next Follow-up" value={cand.next_follow_up_date} />
          <Field label="Remarks" value={cand.availability_remarks} />
        </Card>

        <Card title="6. Resume & Profile Metadata">
          <Field label="Resume File" value={cand.resume_original_name || 'No resume uploaded'} />
          <Field label="Resume Version" value={`v${cand.resume_version}`} />
          <Field label="Created At" value={cand.created_at ? new Date(cand.created_at).toLocaleString() : '-'} />
          <Field label="Last Updated" value={cand.updated_at ? new Date(cand.updated_at).toLocaleString() : '-'} />
        </Card>
      </div>

      {/* Internal Notes & History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {user?.role !== 'resource_manager' && (
          <Card title="7. Internal Notes">
            <form onSubmit={handleAddNote} className="flex gap-2 mb-4">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add an internal note..."
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button type="submit" className="inline-flex items-center gap-1 px-3 py-2 bg-slate-800 text-white text-xs font-medium rounded-lg">
                <MessageSquarePlus className="w-4 h-4" /> Add
              </button>
            </form>
            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {(cand.notes || []).length === 0 ? (
                <p className="text-xs text-slate-400">No internal notes yet.</p>
              ) : (
                cand.notes.map((n) => (
                  <div key={n.note_id} className="p-3 bg-cream-100 rounded-lg border border-slate-100">
                    <p className="text-sm text-slate-800">{n.note}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {n.author_name} • {new Date(n.created_at).toLocaleString()}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>
        )}

        <Card title="8. Profile History">
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {(cand.history || []).length === 0 ? (
              <p className="text-xs text-slate-400">No availability or salary changes recorded yet.</p>
            ) : (
              cand.history.map((h) => (
                <div key={h.history_id} className="p-3 bg-cream-100 rounded-lg border border-slate-100 text-xs">
                  <div className="font-semibold text-slate-700">{h.change_type}</div>
                  <div className="text-slate-600 mt-0.5">
                    {h.old_value || '-'} → <span className="font-medium text-forest-700">{h.new_value}</span>
                  </div>
                  <div className="text-slate-400 mt-1">
                    by {h.user_name} • {new Date(h.created_at).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Update Availability Modal */}
      {showAvailModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleAvailabilitySave} className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Update Candidate Availability</h3>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Availability Status</label>
              <select
                value={availForm.availability_status}
                onChange={(e) => setAvailForm({ ...availForm, availability_status: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {['Immediately Available', 'Open to Work', 'Serving Notice Period', 'Available Soon', 'On Hold', 'Not Looking', 'Unverified'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Notice Period</label>
              <input
                value={availForm.notice_period}
                onChange={(e) => setAvailForm({ ...availForm, notice_period: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Available From</label>
                <input
                  type="date"
                  value={availForm.available_from}
                  onChange={(e) => setAvailForm({ ...availForm, available_from: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Next Follow-up</label>
                <input
                  type="date"
                  value={availForm.next_follow_up_date}
                  onChange={(e) => setAvailForm({ ...availForm, next_follow_up_date: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Remarks</label>
              <textarea
                rows={2}
                value={availForm.availability_remarks}
                onChange={(e) => setAvailForm({ ...availForm, availability_remarks: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={availForm.confirm_availability}
                onChange={(e) => setAvailForm({ ...availForm, confirm_availability: e.target.checked })}
              />
              Mark availability as explicitly confirmed today
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAvailModal(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-sm bg-forest-600 text-white rounded-lg hover:bg-forest-700">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

function Card({ title, children }) {
  return (
    <div className="bg-white border border-cream-200 rounded-xl p-5 space-y-3">
      <h2 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">{title}</h2>
      <div className="space-y-2">{children}</div>
    </div>
  )
}

function Field({ label, value }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="text-slate-900 font-medium text-right">{value || '-'}</span>
    </div>
  )
}
