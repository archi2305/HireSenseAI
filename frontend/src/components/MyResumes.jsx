import { useEffect, useState } from "react"
import axios from "axios"
import { useNavigate } from "react-router-dom"
import { FileText, Download, Trash2, ExternalLink, Upload, Search } from "lucide-react"
import toast from "react-hot-toast"
import { API_BASE_URL } from "../services/api"
import ConfirmModal from "../components/ConfirmModal"
import EmptyState from "../components/EmptyState"

function scoreBadge(score) {
  if (score >= 80) return "badge-success"
  if (score >= 60) return "badge-warning"
  return "badge-error"
}

function MyResumes({ searchQuery = "", showHeader = true }) {
  const navigate = useNavigate()
  const [resumes, setResumes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [localSearch, setLocalSearch] = useState(searchQuery)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setLocalSearch(searchQuery)
  }, [searchQuery])

  const fetchResumes = async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await axios.get(`${API_BASE_URL}/analyses`)
      setResumes(Array.isArray(response.data) ? response.data : [])
    } catch (err) {
      console.error("Failed to load resumes", err)
      setError("Unable to load resumes from the server.")
      setResumes([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchResumes()
  }, [])

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await axios.delete(`${API_BASE_URL}/candidate/${deleteTarget.id}`)
      toast.success("Resume deleted.")
      setResumes((prev) => prev.filter((item) => item.id !== deleteTarget.id))
      setDeleteTarget(null)
    } catch {
      toast.error("Failed to delete resume.")
    } finally {
      setDeleting(false)
    }
  }

  const query = (localSearch || "").trim().toLowerCase()
  const filtered = resumes.filter((item) => {
    if (!query) return true
    return `${item.resume_name || ""} ${item.job_role || ""}`.toLowerCase().includes(query)
  })

  return (
    <div className="space-y-6">
      {showHeader && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="page-eyebrow">Library</p>
            <h2 className="page-title mt-1">My Resumes</h2>
            <p className="page-subtitle mt-1">
              Manage uploaded resumes, inspect ATS score reports, or download original files.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px]">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-theme-textSecondary" />
              <input
                className="input pl-9"
                placeholder="Filter resumes..."
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
              />
            </div>
            <button type="button" onClick={() => navigate("/analyzer")} className="btn btn-primary">
              <Upload size={15} />
              Upload Resume
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-[var(--error-border)] bg-[var(--error-soft)] px-4 py-3 text-[13px] text-[var(--error)]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="card p-5 space-y-3">
              <div className="skeleton h-10 w-10" />
              <div className="skeleton h-4 w-3/4" />
              <div className="skeleton h-3 w-1/2" />
              <div className="skeleton h-2 w-full" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-8">
          <EmptyState
            icon={FileText}
            title={query ? "No matching resumes" : "No resumes uploaded yet"}
            description={
              query
                ? `No resumes matched “${localSearch}”. Try a different search term.`
                : "Upload your first PDF or DOCX resume to start tracking ATS readiness."
            }
            action={
              !query && (
                <button type="button" onClick={() => navigate("/analyzer")} className="btn btn-primary">
                  <Upload size={14} />
                  Upload Resume
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((resume) => {
            const score = Number(resume.ats_score ?? 0)
            return (
              <div key={resume.id} className="card card-interactive flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-theme-accentSoft text-theme-accentText">
                    <FileText size={18} />
                  </div>
                  <span className={`badge tabular-nums ${scoreBadge(score)}`}>{score}% ATS</span>
                </div>

                <h3 className="mt-4 text-[14px] font-semibold text-theme-text truncate" title={resume.resume_name}>
                  {resume.resume_name || "Untitled Resume"}
                </h3>
                <p className="mt-0.5 text-[12px] text-theme-textSecondary truncate">
                  {resume.job_role || "General role"}
                </p>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-[11px] text-theme-textSecondary mb-1.5">
                    <span>ATS Score</span>
                    <span className="tabular-nums font-medium text-theme-text">{score}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-theme-surfaceMuted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-theme-accent transition-all duration-300"
                      style={{ width: `${Math.max(4, Math.min(100, score))}%` }}
                    />
                  </div>
                </div>

                <p className="mt-3 text-[11px] text-theme-textSecondary">
                  Analyzed{" "}
                  {resume.date
                    ? new Date(resume.date).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "recently"}
                </p>

                <div className="mt-4 flex items-center gap-2 border-t border-theme-border pt-3.5">
                  <button
                    type="button"
                    onClick={() => navigate(`/results/${resume.id}`)}
                    className="btn btn-secondary flex-1 py-2 text-[12px]"
                  >
                    <ExternalLink size={13} />
                    Report
                  </button>
                  <a
                    href={`${API_BASE_URL}/download/${resume.id}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Download ${resume.resume_name}`}
                    title="Download file"
                    className="btn btn-secondary px-2.5 py-2"
                  >
                    <Download size={14} />
                  </a>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(resume)}
                    aria-label={`Delete ${resume.resume_name}`}
                    title="Delete resume"
                    className="btn btn-secondary px-2.5 py-2 hover:border-[var(--error-border)] hover:bg-[var(--error-soft)] hover:text-[var(--error)]"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete resume"
        description={`Are you sure you want to permanently delete “${deleteTarget?.resume_name || "this resume"}” and its analysis report?`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  )
}

export default MyResumes
