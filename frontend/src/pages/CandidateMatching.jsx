import React, { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Target, Loader2, ArrowRight } from "lucide-react"
import toast from "react-hot-toast"
import { rootApi } from "../services/api"
import EmptyState from "../components/EmptyState"

export default function CandidateMatching() {
  const navigate = useNavigate()
  const [jobDescription, setJobDescription] = useState("")
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState(null)

  const handleMatch = async (e) => {
    e.preventDefault()
    if (!jobDescription.trim()) {
      toast.error("Please paste a job description to rank candidates.")
      return
    }
    setLoading(true)
    try {
      const formData = new FormData()
      formData.append("job_description", jobDescription)
      const res = await rootApi.post("/candidates/match", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      setResults(Array.isArray(res.data) ? res.data : [])
      toast.success("Candidates ranked by job fit.")
    } catch {
      toast.error("Unable to match candidates right now.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <p className="page-eyebrow">Intelligence</p>
        <h2 className="page-title mt-1">Candidate Matching</h2>
        <p className="page-subtitle mt-1">
          Rank your stored resumes against a job description using ATS and semantic similarity scoring.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form onSubmit={handleMatch} className="card p-5 space-y-4">
          <div>
            <label htmlFor="jd-match" className="label">Job Description</label>
            <textarea
              id="jd-match"
              className="input min-h-[280px] resize-y"
              placeholder="Paste role responsibilities and required skills..."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
            />
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary w-full py-2.5">
            {loading ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Matching...
              </>
            ) : (
              <>
                <Target size={15} />
                Run Match
              </>
            )}
          </button>
        </form>

        <div className="card overflow-hidden lg:col-span-2">
          <div className="border-b border-theme-border px-5 py-4 flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-theme-text">Ranked Candidates</h3>
            {results && <span className="badge badge-accent">{results.length} matched</span>}
          </div>

          {!results ? (
            <EmptyState
              icon={Target}
              title="Ready to rank candidates"
              description="Paste a job description on the left and click Run Match."
            />
          ) : results.length === 0 ? (
            <EmptyState
              icon={Target}
              title="No candidates available"
              description="Upload and analyze resumes first to compare them against job descriptions."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="saas-table">
                <thead>
                  <tr>
                    <th>Candidate</th>
                    <th>Role</th>
                    <th>Match %</th>
                    <th>Top Skills</th>
                    <th className="text-right">Report</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((item) => (
                    <tr key={item.id}>
                      <td className="font-medium">{item.name}</td>
                      <td className="text-theme-textSecondary">{item.role || "General"}</td>
                      <td>
                        <span
                          className={`badge tabular-nums ${
                            item.match_percentage >= 80
                              ? "badge-success"
                              : item.match_percentage >= 60
                              ? "badge-warning"
                              : "badge-error"
                          }`}
                        >
                          {item.match_percentage}%
                        </span>
                      </td>
                      <td className="text-theme-textSecondary text-[12px]">
                        {(item.skills || []).slice(0, 4).join(", ") || "—"}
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
    </div>
  )
}
