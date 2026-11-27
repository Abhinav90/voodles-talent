import React, { useState } from 'react'
import { AlertTriangle, CheckCircle2, FileSpreadsheet, FileUp } from 'lucide-react'
import api from '../api/client'

export default function ResumeManagementPage() {
  const [bulkResults, setBulkResults] = useState([])
  const [uploading, setUploading] = useState(false)
  const [csvResult, setCsvResult] = useState(null)

  const handleBulkUpload = async (e) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return
    setUploading(true)
    try {
      const fd = new FormData()
      files.forEach((f) => fd.append('files', f))
      const res = await api.post('/resumes/bulk-parse', fd)
      setBulkResults(res.data.results.map((r) => ({ ...r, saved: false })))
    } finally {
      setUploading(false)
    }
  }

  const handleSaveParsed = async (idx) => {
    const item = bulkResults[idx]
    const p = item.parsed
    await api.post('/candidates', {
      full_name: p.full_name || item.filename,
      email: p.email || null,
      phone: p.phone || null,
      current_job_title: p.current_job_title || null,
      current_company: p.current_company || null,
      total_experience: p.total_experience || 0,
      highest_qualification: p.highest_qualification || null,
      resume_file_path: item.resume_file_path,
      resume_original_name: item.resume_original_name,
      resume_extracted_text: p.extracted_text || '',
      availability_status: 'Unverified',
      source: 'Bulk Resume Upload',
      skills: (p.skills || []).map((s) => ({ skill_name: s, skill_type: 'primary' })),
    })
    setBulkResults((prev) => prev.map((r, i) => (i === idx ? { ...r, saved: true } : r)))
  }

  const handleCsvImport = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const fd = new FormData()
    fd.append('file', file)
    const res = await api.post('/import/csv', fd)
    setCsvResult(res.data)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Resume Management & Bulk Import</h1>
        <p className="text-sm text-slate-500">Upload multiple PDF/DOCX resumes or import candidate records via CSV</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-cream-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-800">Bulk Resume Upload (PDF / DOCX)</h2>
          <p className="text-xs text-slate-500">Select multiple resumes. Each file is parsed independently and checked for duplicates before saving.</p>
          <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-forest-600 hover:bg-forest-700 text-white text-sm font-medium rounded-lg cursor-pointer">
            <FileUp className="w-4 h-4" />
            <span>{uploading ? 'Processing Resumes...' : 'Select Multiple Resumes'}</span>
            <input type="file" multiple accept=".pdf,.docx" onChange={handleBulkUpload} className="hidden" />
          </label>
        </div>

        <div className="bg-white border border-cream-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-800">CSV Candidate Import</h2>
          <p className="text-xs text-slate-500">Columns supported: Candidate Name, Email, Phone, Current Role, Skills, Experience, Current CTC, Expected CTC, Availability, Location.</p>
          <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg cursor-pointer">
            <FileSpreadsheet className="w-4 h-4" />
            <span>Upload CSV File</span>
            <input type="file" accept=".csv" onChange={handleCsvImport} className="hidden" />
          </label>
          {csvResult && (
            <div className="p-3 bg-cream-100 border border-cream-200 rounded-lg text-xs">
              Imported: <strong>{csvResult.created}</strong> • Skipped: <strong>{csvResult.skipped}</strong>
            </div>
          )}
        </div>
      </div>

      {bulkResults.length > 0 && (
        <div className="bg-white border border-cream-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-800">Extracted Resumes Review ({bulkResults.length})</h3>
          <div className="divide-y divide-slate-100">
            {bulkResults.map((r, idx) => (
              <div key={idx} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-sm text-slate-800">{r.filename}</div>
                  {r.status === 'error' ? (
                    <div className="text-xs text-rose-600">{r.error}</div>
                  ) : (
                    <div className="text-xs text-slate-600">
                      Name: <strong>{r.parsed.full_name || 'N/A'}</strong> • Email: {r.parsed.email || 'N/A'} • Skills: {(r.parsed.skills || []).slice(0, 5).join(', ')}
                    </div>
                  )}
                  {r.duplicates?.length > 0 && (
                    <div className="text-xs text-amber-700 inline-flex items-center gap-1 mt-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> Potential duplicate: {r.duplicates[0].full_name} ({r.duplicates[0].candidate_code})
                    </div>
                  )}
                </div>
                {r.status === 'ok' && (
                  r.saved ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                      <CheckCircle2 className="w-4 h-4" /> Saved
                    </span>
                  ) : (
                    <button
                      onClick={() => handleSaveParsed(idx)}
                      className="px-3 py-1.5 bg-forest-600 text-white text-xs font-medium rounded-lg hover:bg-forest-700"
                    >
                      Confirm & Save
                    </button>
                  )
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
