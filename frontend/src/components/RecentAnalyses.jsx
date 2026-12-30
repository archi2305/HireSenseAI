import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import axios from "axios"
import { Eye } from "lucide-react"
import { API_BASE_URL } from "../services/api"

function getScoreBadge(score) {
  if (score >= 80) return "badge-success"
  if (score >= 60) return "badge-warning"
  return "badge-error"
}

function RecentAnalyses({ searchQuery = "" }) {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchAnalyses = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/analyses`)
        setItems(Array.isArray(res.data) ? res.data : [])
      } catch (err) {
        console.error("Failed to load recent analyses", err)
        setError("Failed to load analyses.")
        setItems([])
      } finally {
        setLoading(false)
      }
    }
    fetchAnalyses()
  }, [])

  const query = (searchQuery || "").toLowerCase()
  const filteredData = items.filter((item) =>
    `${item.resume_name || ""} ${item.job_role || ""}`.toLowerCase().includes(query)
  )

  return (
    <div className="card overflow-hidden">
      <div className="border-b border-theme-border px-5 py-4">
        <h2 className="text-[15px] font-semibold text-theme-text">Recent Resume Analyses</h2>
      </div>

      {loading && <p className="py-8 text-center text-[13px] text-theme-textSecondary">Loading analyses...</p>}
      {error && !loading && <p className="py-8 text-center text-[13px] text-[var(--error)]">{error}</p>}
      {!loading && !error && filteredData.length === 0 && (
        <p className="py-8 text-center text-[13px] text-theme-textSecondary">No analyses found.</p>
      )}

      {!loading && !error && filteredData.length > 0 && (
        <div className="overflow-x-auto">
          <table className="saas-table">
            <thead>
              <tr>
                <th>Resume</th>
                <th>Role</th>
                <th>ATS Score</th>
                <th>Date</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredData.map((item) => (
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
                      onClick={() => navigate(`/results/${item.id}`)}
                      className="btn btn-secondary px-3 py-1.5 text-[12px]"
                    >
                      <Eye size={13} />
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default RecentAnalyses
