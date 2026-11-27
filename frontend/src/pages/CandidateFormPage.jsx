import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, FileUp, Save } from 'lucide-react'
import api from '../api/client'

export default function CandidateFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    alternate_phone: '',
    location: '',
    preferred_location: '',
    linkedin_url: '',
    github_url: '',
    current_job_title: '',
    target_job_role: '',
    current_company: '',
    total_experience: '',
    relevant_experience: '',
    employment_type: 'Full-time',
    highest_qualification: '',
    graduation_year: '',
    certifications: '',
    previous_employment: '',
    primary_skills_text: '',
    secondary_skills_text: '',
    current_ctc: '',
    expected_ctc: '',
    current_in_hand: '',
    expected_in_hand: '',
    currency: 'INR',
    currently_looking: true,
    availability_status: 'Open to Work',
    notice_period: '',
    last_working_date: '',
    available_from: '',
    preferred_employment_type: 'Full-time',
    open_to_relocation: false,
    open_to_remote: true,
    resume_file_path: '',
    resume_original_name: '',
    resume_extracted_text: '',
    source: '',
    internal_remarks: '',
    verification_status: 'Unverified',
    consent_recorded: true,
    profile_status: 'complete',
  })

  const [duplicates, setDuplicates] = useState([])
  const [parsing, setParsing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (isEdit) {
      api.get(`/candidates/${id}`).then((res) => {
        const d = res.data
        setForm({
          ...d,
          total_experience: d.total_experience ?? '',
          relevant_experience: d.relevant_experience ?? '',
          graduation_year: d.graduation_year ?? '',
          current_ctc: d.current_ctc ?? '',
          expected_ctc: d.expected_ctc ?? '',
          current_in_hand: d.current_in_hand ?? '',
          expected_in_hand: d.expected_in_hand ?? '',
          last_working_date: d.last_working_date || '',
          available_from: d.available_from || '',
          primary_skills_text: (d.primary_skills || []).join(', '),
          secondary_skills_text: (d.secondary_skills || []).join(', '),
        })
      })
    }
  }, [id, isEdit])

  const checkDups = async (emailVal, phoneVal, nameVal) => {
    if (!emailVal && !phoneVal && !nameVal) return
    try {
      const res = await api.post('/candidates/check-duplicates', {
        email: emailVal || null,
        phone: phoneVal || null,
        full_name: nameVal || null,
        exclude_candidate_id: isEdit ? Number(id) : null,
      })
      setDuplicates(res.data.duplicates || [])
    } catch {}
  }

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setParsing(true)
    setError('')
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await api.post('/resumes/parse', fd)
      const { resume_file_path, resume_original_name, parsed } = res.data
      setForm((prev) => ({
        ...prev,
        resume_file_path,
        resume_original_name,
        resume_extracted_text: parsed.extracted_text || '',
        full_name: parsed.full_name || prev.full_name,
        email: parsed.email || prev.email,
        phone: parsed.phone || prev.phone,
        linkedin_url: parsed.linkedin_url || prev.linkedin_url,
        github_url: parsed.github_url || prev.github_url,
        current_job_title: parsed.current_job_title || prev.current_job_title,
        current_company: parsed.current_company || prev.current_company,
        total_experience: parsed.total_experience || prev.total_experience,
        highest_qualification: parsed.highest_qualification || prev.highest_qualification,
        certifications: parsed.certifications || prev.certifications,
        primary_skills_text: parsed.skills?.length ? parsed.skills.join(', ') : prev.primary_skills_text,
      }))
      checkDups(parsed.email, parsed.phone, parsed.full_name)
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to parse resume')
    } finally {
      setParsing(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')

    const toNum = (v) => (v === '' || v === null || v === undefined ? null : Number(v))
    const skills = [
      ...form.primary_skills_text.split(',').map((s) => s.trim()).filter(Boolean).map((s) => ({ skill_name: s, skill_type: 'primary' })),
      ...form.secondary_skills_text.split(',').map((s) => s.trim()).filter(Boolean).map((s) => ({ skill_name: s, skill_type: 'secondary' })),
    ]

    const payload = {
      ...form,
      total_experience: toNum(form.total_experience) ?? 0,
      relevant_experience: toNum(form.relevant_experience) ?? 0,
      graduation_year: toNum(form.graduation_year),
      current_ctc: toNum(form.current_ctc),
      expected_ctc: toNum(form.expected_ctc),
      current_in_hand: toNum(form.current_in_hand),
      expected_in_hand: toNum(form.expected_in_hand),
      last_working_date: form.last_working_date || null,
      available_from: form.available_from || null,
      skills,
    }
    delete payload.primary_skills_text
    delete payload.secondary_skills_text

    try {
      if (isEdit) {
        await api.put(`/candidates/${id}`, payload)
        navigate(`/candidates/${id}`)
      } else {
        const res = await api.post('/candidates', payload)
        navigate(`/candidates/${res.data.candidate_id}`)
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save candidate')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{isEdit ? 'Edit Candidate Profile' : 'Add New Candidate'}</h1>
        <p className="text-sm text-slate-500">Upload a resume to auto-populate fields or enter candidate details manually</p>
      </div>

      {/* Resume Auto-Extraction Box */}
      <div className="bg-forest-50 border border-forest-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-forest-900">Resume Upload & Information Extraction</h2>
          <p className="text-xs text-forest-700 mt-0.5">
            Upload PDF or DOCX to extract name, contact, skills, and experience for review before saving.
            {form.resume_original_name && <span className="ml-2 font-semibold">Uploaded: {form.resume_original_name}</span>}
          </p>
        </div>
        <label className="inline-flex items-center gap-2 px-4 py-2 bg-forest-600 hover:bg-forest-700 text-white text-sm font-medium rounded-lg cursor-pointer shrink-0">
          <FileUp className="w-4 h-4" />
          <span>{parsing ? 'Extracting...' : 'Upload & Extract'}</span>
          <input type="file" accept=".pdf,.docx" onChange={handleResumeUpload} className="hidden" />
        </label>
      </div>

      {duplicates.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-amber-800 font-semibold text-sm">
            <AlertTriangle className="w-4 h-4" /> Potential Duplicate Candidate(s) Detected
          </div>
          {duplicates.map((d) => (
            <div key={d.candidate_id} className="flex items-center justify-between text-xs bg-white p-2.5 rounded-lg border border-amber-200">
              <div>
                <span className="font-semibold">{d.full_name}</span> ({d.candidate_code}) — {d.email || d.phone}
                <span className="ml-2 text-amber-700">[Matched: {d.match_reasons.join(', ')}]</span>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/candidates/${d.candidate_id}`)}
                className="text-forest-600 font-medium hover:underline"
              >
                Open Existing Profile
              </button>
            </div>
          ))}
        </div>
      )}

      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-lg">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section A */}
        <section className="bg-white border border-cream-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">Section A – Personal Information</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Input label="Full Name *" required value={form.full_name} onChange={(v) => setForm({ ...form, full_name: v })} onBlur={() => checkDups(form.email, form.phone, form.full_name)} />
            <Input label="Email Address" type="email" value={form.email || ''} onChange={(v) => setForm({ ...form, email: v })} onBlur={() => checkDups(form.email, form.phone, form.full_name)} />
            <Input label="Primary Contact Number" value={form.phone || ''} onChange={(v) => setForm({ ...form, phone: v })} onBlur={() => checkDups(form.email, form.phone, form.full_name)} />
            <Input label="Alternate Contact Number" value={form.alternate_phone || ''} onChange={(v) => setForm({ ...form, alternate_phone: v })} />
            <Input label="Current Location" value={form.location || ''} onChange={(v) => setForm({ ...form, location: v })} />
            <Input label="Preferred Location" value={form.preferred_location || ''} onChange={(v) => setForm({ ...form, preferred_location: v })} />
            <Input label="LinkedIn Profile URL" value={form.linkedin_url || ''} onChange={(v) => setForm({ ...form, linkedin_url: v })} />
            <Input label="GitHub / Portfolio URL" value={form.github_url || ''} onChange={(v) => setForm({ ...form, github_url: v })} />
          </div>
        </section>

        {/* Section B */}
        <section className="bg-white border border-cream-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">Section B – Professional Information</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Input label="Current Job Title" value={form.current_job_title || ''} onChange={(v) => setForm({ ...form, current_job_title: v })} />
            <Input label="Target Job Role" value={form.target_job_role || ''} onChange={(v) => setForm({ ...form, target_job_role: v })} />
            <Input label="Current Company" value={form.current_company || ''} onChange={(v) => setForm({ ...form, current_company: v })} />
            <Input label="Total Experience (Years)" type="number" step="0.1" value={form.total_experience} onChange={(v) => setForm({ ...form, total_experience: v })} />
            <Input label="Relevant Experience (Years)" type="number" step="0.1" value={form.relevant_experience} onChange={(v) => setForm({ ...form, relevant_experience: v })} />
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Employment Type</label>
              <select value={form.employment_type || 'Full-time'} onChange={(e) => setForm({ ...form, employment_type: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="Full-time">Full-time</option>
                <option value="Contract">Contract</option>
                <option value="Part-time">Part-time</option>
              </select>
            </div>
            <Input label="Highest Qualification" value={form.highest_qualification || ''} onChange={(v) => setForm({ ...form, highest_qualification: v })} />
            <Input label="Graduation Year" type="number" value={form.graduation_year} onChange={(v) => setForm({ ...form, graduation_year: v })} />
            <Input label="Certifications" value={form.certifications || ''} onChange={(v) => setForm({ ...form, certifications: v })} />
          </div>
        </section>

        {/* Section C */}
        <section className="bg-white border border-cream-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">Section C – Technical Skills</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Primary Skills (comma-separated)" placeholder="Java, Spring Boot, Microservices" value={form.primary_skills_text} onChange={(v) => setForm({ ...form, primary_skills_text: v })} />
            <Input label="Secondary Skills (comma-separated)" placeholder="MySQL, Docker, AWS, REST APIs" value={form.secondary_skills_text} onChange={(v) => setForm({ ...form, secondary_skills_text: v })} />
          </div>
        </section>

        {/* Section D */}
        <section className="bg-white border border-cream-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">Section D – Compensation Details (Annual CTC vs Monthly In-Hand)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <Input label="Current CTC (Annual LPA)" type="number" step="0.1" value={form.current_ctc} onChange={(v) => setForm({ ...form, current_ctc: v })} />
            <Input label="Expected CTC (Annual LPA)" type="number" step="0.1" value={form.expected_ctc} onChange={(v) => setForm({ ...form, expected_ctc: v })} />
            <Input label="Current In-Hand (Monthly)" type="number" value={form.current_in_hand} onChange={(v) => setForm({ ...form, current_in_hand: v })} />
            <Input label="Expected In-Hand (Monthly)" type="number" value={form.expected_in_hand} onChange={(v) => setForm({ ...form, expected_in_hand: v })} />
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Currency</label>
              <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="INR">INR</option>
                <option value="USD">USD</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
        </section>

        {/* Section E */}
        <section className="bg-white border border-cream-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">Section E – Availability Information</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Availability Status</label>
              <select value={form.availability_status} onChange={(e) => setForm({ ...form, availability_status: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                {['Immediately Available', 'Open to Work', 'Serving Notice Period', 'Available Soon', 'On Hold', 'Not Looking', 'Unverified'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <Input label="Notice Period" placeholder="e.g. 30 Days / Immediate" value={form.notice_period || ''} onChange={(v) => setForm({ ...form, notice_period: v })} />
            <Input label="Last Working Date" type="date" value={form.last_working_date || ''} onChange={(v) => setForm({ ...form, last_working_date: v })} />
            <Input label="Available From Date" type="date" value={form.available_from || ''} onChange={(v) => setForm({ ...form, available_from: v })} />
          </div>
          <div className="flex flex-wrap gap-6 pt-2">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={form.currently_looking} onChange={(e) => setForm({ ...form, currently_looking: e.target.checked })} />
              Currently Looking for a Job
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={form.open_to_relocation} onChange={(e) => setForm({ ...form, open_to_relocation: e.target.checked })} />
              Open to Relocation
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={form.open_to_remote} onChange={(e) => setForm({ ...form, open_to_remote: e.target.checked })} />
              Open to Remote Work
            </label>
          </div>
        </section>

        {/* Section G */}
        <section className="bg-white border border-cream-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">Section G – Internal Information</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input label="Source of Candidate" placeholder="LinkedIn, Naukri, Referral" value={form.source || ''} onChange={(v) => setForm({ ...form, source: v })} />
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Profile Status</label>
              <select value={form.profile_status} onChange={(e) => setForm({ ...form, profile_status: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="complete">Complete</option>
                <option value="incomplete">Incomplete</option>
              </select>
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 pt-5">
              <input type="checkbox" checked={form.consent_recorded} onChange={(e) => setForm({ ...form, consent_recorded: e.target.checked })} />
              Candidate Consent Recorded
            </label>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Internal Remarks</label>
            <textarea rows={2} value={form.internal_remarks || ''} onChange={(e) => setForm({ ...form, internal_remarks: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
        </section>

        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => navigate(-1)} className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-cream-100">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2 bg-forest-600 hover:bg-forest-700 text-white text-sm font-medium rounded-lg disabled:opacity-60">
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : isEdit ? 'Update Candidate' : 'Save Candidate'}
          </button>
        </div>
      </form>
    </div>
  )
}

function Input({ label, value, onChange, type = 'text', required = false, placeholder = '', step, onBlur }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-600 mb-1">{label}</label>
      <input
        type={type}
        required={required}
        step={step}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-forest-500"
      />
    </div>
  )
}
