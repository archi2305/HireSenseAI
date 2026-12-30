import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { UploadCloud, ArrowRight, FileText, X, AlertCircle, Info } from "lucide-react"
import toast from "react-hot-toast"
import { useAnalysis } from "../context/AnalysisContext"
import { analyzeResume } from "../services/analysisService"
import AnalyzerLoadingSteps from "../components/AnalyzerLoadingSteps"

const ROLES = [
  "Backend Developer",
  "Frontend Developer",
  "Full Stack Developer",
  "Mobile App Developer",
  "Data Analyst",
  "ML Engineer",
  "Machine Learning Engineer",
  "DevOps Engineer",
  "Cybersecurity Analyst",
  "UI/UX Designer",
  "Cloud Engineer",
  "Software Engineer",
]

export default function Analyzer() {
  const navigate = useNavigate()
  const fileInputRef = useRef(null)
  const [loading, setLoading] = useState(false)
  const [loadingStep, setLoadingStep] = useState(0)
  const [dragActive, setDragActive] = useState(false)
  const [formError, setFormError] = useState("")
  const [file, setFile] = useState(null)
  const { analysisInput, setAnalysisInput, recordAnalysis, setUploadedResume } = useAnalysis()

  useEffect(() => {
    if (!loading) {
      setLoadingStep(0)
      return
    }
    const timers = [700, 1400, 2100].map((ms, idx) =>
      setTimeout(() => setLoadingStep(idx + 1), ms)
    )
    return () => timers.forEach((t) => clearTimeout(t))
  }, [loading])

  const pickFile = (candidate) => {
    if (!candidate) return
    setFormError("")
    const name = candidate.name.toLowerCase()
    if (!name.endsWith(".pdf") && !name.endsWith(".docx")) {
      const msg = "Invalid file type. Please upload a PDF or DOCX file."
      setFormError(msg)
      toast.error(msg)
      return
    }
    if (candidate.size === 0) {
      const msg = "The selected file is empty."
      setFormError(msg)
      toast.error(msg)
      return
    }
    if (candidate.size > 10 * 1024 * 1024) {
      const msg = "File size must be under 10 MB."
      setFormError(msg)
      toast.error(msg)
      return
    }
    setFile(candidate)
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragActive(false)
    pickFile(e.dataTransfer.files?.[0])
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    setFormError("")
    if (!file) {
      setFormError("Please upload a PDF or DOCX resume file.")
      return
    }
    if (!analysisInput.role.trim()) {
      setFormError("Please select a target role.")
      return
    }
    if (analysisInput.jobDescription.trim() && analysisInput.jobDescription.trim().length < 30) {
      setFormError("Job description should be at least 30 characters, or left blank.")
      return
    }

    setLoading(true)
    try {
      const data = await analyzeResume({
        file,
        role: analysisInput.role,
        jobDescription: analysisInput.jobDescription,
      })

      setUploadedResume({
        name: file.name,
        type: file.type,
        size: file.size,
      })
      recordAnalysis(data)

      if (data?.warning) {
        toast(data.warning, { duration: 6000 })
      } else {
        toast.success("Resume analysis complete.")
      }
      navigate(`/results/${data.id}`)
    } catch (error) {
      const msg = error.message || "Unable to analyze resume."
      setFormError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-[960px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <p className="page-eyebrow">Analyzer</p>
        <h2 className="page-title mt-1">Resume Analyzer</h2>
        <p className="page-subtitle mt-1">
          Upload a PDF or DOCX resume, select the target role, and optionally paste a job description to estimate ATS compatibility.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-[var(--accent-border)] bg-theme-accentSoft px-4 py-3 text-[12px] text-theme-accentText">
        <Info size={15} className="mt-0.5 shrink-0" />
        <span>
          The ATS score is an <strong>estimated compatibility score</strong> based on keyword, skill, experience, project, and formatting signals — not a guarantee of shortlisting or selection.
        </span>
      </div>

      <form onSubmit={onSubmit} className="card p-6 sm:p-7 space-y-6" noValidate>
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-[var(--error-border)] bg-[var(--error-soft)] px-4 py-3 text-[13px] text-[var(--error)]"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div>
          <label className="label">Resume File (PDF or DOCX, max 10 MB)</label>
          {!file ? (
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setDragActive(true)
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault()
                  fileInputRef.current?.click()
                }
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                dragActive
                  ? "border-theme-accent bg-theme-accentSoft"
                  : "border-theme-border bg-theme-bg hover:border-theme-accent"
              }`}
            >
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-theme-surface border border-theme-border text-theme-accent">
                <UploadCloud size={22} />
              </div>
              <p className="text-[14px] font-medium text-theme-text">
                Drop your resume here, or <span className="text-theme-accentText underline">browse files</span>
              </p>
              <p className="mt-1 text-[12px] text-theme-textSecondary">Supports .pdf and .docx up to 10 MB</p>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-theme-border bg-theme-bg px-4 py-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-theme-accentSoft text-theme-accentText">
                  <FileText size={18} />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-theme-text">{file.name}</p>
                  <p className="text-[12px] text-theme-textSecondary">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFile(null)}
                aria-label="Remove selected file"
                className="rounded-lg p-1.5 text-theme-textSecondary hover:bg-theme-hover hover:text-theme-text transition-colors"
              >
                <X size={16} />
              </button>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx"
            className="hidden"
            onChange={(e) => pickFile(e.target.files?.[0] || null)}
          />
        </div>

        <div>
          <label htmlFor="target-role" className="label">Target Role</label>
          <select
            id="target-role"
            className="input"
            value={analysisInput.role}
            onChange={(e) => setAnalysisInput((prev) => ({ ...prev, role: e.target.value }))}
          >
            <option value="">Select a target role</option>
            {ROLES.map((role) => (
              <option key={role} value={role}>{role}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="job-description" className="label">
            Job Description <span className="font-normal text-theme-textSecondary">(Optional)</span>
          </label>
          <textarea
            id="job-description"
            className="input min-h-[180px] resize-y"
            rows={7}
            placeholder="Paste the job description and key requirements for more precise skill matching..."
            value={analysisInput.jobDescription}
            onChange={(e) => setAnalysisInput((prev) => ({ ...prev, jobDescription: e.target.value }))}
          />
          <p className="mt-1.5 text-[12px] text-theme-textSecondary">
            Leave blank to score against standard role benchmarks.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-theme-border pt-5">
          <button type="button" onClick={() => navigate("/dashboard")} className="btn btn-secondary" disabled={loading}>
            Cancel
          </button>
          <button type="submit" disabled={loading || !file} className="btn btn-primary">
            {loading ? "Analyzing..." : "Analyze Resume"}
            {!loading && <ArrowRight size={15} />}
          </button>
        </div>
      </form>

      {loading && <AnalyzerLoadingSteps currentStep={loadingStep} />}
    </div>
  )
}
