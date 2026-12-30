import { useEffect, useState } from "react"
import axios from "axios"
import { History as HistoryIcon, Trash2 } from "lucide-react"
import toast from "react-hot-toast"
import { API_BASE_URL } from "../services/api"
import ConfirmModal from "./ConfirmModal"

function getScoreBadge(score) {
  if (score >= 80) return "badge-success"
  if (score >= 60) return "badge-warning"
  return "badge-error"
}

function History({ searchQuery = "" }) {
  const [analyses, setAnalyses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/analyses`)
        setAnalyses(Array.isArray(response.data) ? response.data : [])
      } catch (err) {
        console.error("Failed to load history", err)
        setError("Failed to load history.")
      } finally {
        setLoading(false)
      }
    }
    fetchHistory()
  }, [])

  const query = (searchQuery || "").toLowerCase()
  const filtered = analyses.filter((item) =>
    `${item.resume_name || ""} ${item.job_role || ""}`.toLowerCase().includes(query)
  )

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await axios.delete(`${API_BASE_URL}/candidate/${deleteTarget.id}`)
      setAnalyses((prev) => prev.filter((item) => item.id !== deleteTarget.id))
      toast.success("Analysis deleted.")
      setDeleteTarget(null)
    } catch {
      toast.error("Failed to delete analysis.")
    }
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-3 border-b border-theme-border px-5 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-theme-accentSoft text-theme-accentText">
          <HistoryIcon size={18} />
        </div>
        <h2 className="text-[15px] font-semibold text-theme-text">Resume Analysis History</h2>
      </div>

      {loading && <p className="py-8 text-center text-[13px] text-theme-textSecondary">Loading history...</p>}
      {error && !loading && <p className="py-8 text-center text-[13px] text-[var(--error)]">{error}</p>}
      {!loading && !error && filtered.length === 0 && (
        <p className="py-8 text-center text-[13px] text-theme-textSecondary">No analysis history found.</p>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="overflow-x-auto">
          <table className="saas-table">
            <thead>
              <tr>
                <th>Resume</th>
                <th>Job Role</th>
                <th>ATS Score</th>
                <th>Date</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td className="font-medium">{item.resume_name}</td>
                  <td className="text-theme-textSecondary">{item.job_role}</td>
                  <td>
                    <span className={`badge tabular-nums ${getScoreBadge(item.ats_score)}`}>
                      {item.ats_score}%
                    </span>
                  </td>
                  <td className="text-theme-textSecondary">
                    {item.date ? new Date(item.date).toLocaleDateString() : "—"}
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Delete ${item.resume_name}`}
                      className="btn btn-ghost px-2 py-1.5 text-theme-textSecondary hover:text-[var(--error)]"
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete analysis"
        description={`Delete “${deleteTarget?.resume_name || "this record"}” permanently?`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  )
}

export default History
