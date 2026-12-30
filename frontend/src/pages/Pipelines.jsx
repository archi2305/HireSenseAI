import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import axios from "axios"
import { Workflow, ArrowRight } from "lucide-react"
import EmptyState from "../components/EmptyState"
import { API_BASE_URL } from "../services/api"

const getPipelineStatus = (score) => {
  const numeric = Number(score || 0)
  if (numeric >= 80) return { label: "Shortlisted", cls: "badge-success" }
  if (numeric >= 50) return { label: "In review", cls: "badge-warning" }
  return { label: "Needs review", cls: "badge-error" }
}

export default function Pipelines() {
  const navigate = useNavigate()
  const [pipelines, setPipelines] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchPipelines = async () => {
      setLoading(true)
      try {
        const response = await axios.get(`${API_BASE_URL}/candidates`)
        const normalized = (Array.isArray(response.data) ? response.data : []).map((item) => ({
          id: item.id,
          name: item.name,
          role: item.role,
          score: item.ats_score,
          status: getPipelineStatus(item.ats_score),
        }))
        setPipelines(normalized)
      } catch {
        setPipelines([])
      } finally {
        setLoading(false)
      }
    }
    fetchPipelines()
  }, [])

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <p className="page-eyebrow">Workspace</p>
        <h2 className="page-title mt-1">Candidate Pipelines</h2>
        <p className="page-subtitle mt-1">Review resume status grouped by ATS score threshold.</p>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-10 w-full" />
            ))}
          </div>
        ) : pipelines.length === 0 ? (
          <EmptyState
            icon={Workflow}
            title="No pipeline records yet"
            description="Upload resumes in the Analyzer to populate candidate pipelines."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="saas-table">
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Role</th>
                  <th>ATS Score</th>
                  <th>Stage</th>
                  <th className="text-right">Report</th>
                </tr>
              </thead>
              <tbody>
                {pipelines.map((item) => (
                  <tr key={item.id}>
                    <td className="font-medium">{item.name || "Untitled"}</td>
                    <td className="text-theme-textSecondary">{item.role || "General"}</td>
                    <td className="tabular-nums">{item.score ?? 0}%</td>
                    <td>
                      <span className={`badge ${item.status.cls}`}>{item.status.label}</span>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => navigate(`/results/${item.id}`)}
                        className="btn btn-secondary px-3 py-1.5 text-[12px]"
                      >
                        Open <ArrowRight size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
