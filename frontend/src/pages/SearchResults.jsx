import { useEffect, useMemo, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import axios from "axios"
import { Search, ArrowRight, FileText, User } from "lucide-react"
import EmptyState from "../components/EmptyState"
import { API_BASE_URL } from "../services/api"

const useQuery = () => new URLSearchParams(useLocation().search)

export default function SearchResults() {
  const navigate = useNavigate()
  const queryParams = useQuery()
  const q = (queryParams.get("q") || "").trim()
  const [candidates, setCandidates] = useState([])
  const [analyses, setAnalyses] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!q) {
      setCandidates([])
      setAnalyses([])
      return
    }

    let cancelled = false
    const fetchResults = async () => {
      setLoading(true)
      try {
        const [candidateRes, analysesRes] = await Promise.all([
          axios.get(`${API_BASE_URL}/candidates?search=${encodeURIComponent(q)}`),
          axios.get(`${API_BASE_URL}/analyses`),
        ])
        if (cancelled) return
        setCandidates(Array.isArray(candidateRes.data) ? candidateRes.data : [])

        const lower = q.toLowerCase()
        const filteredAnalyses = (Array.isArray(analysesRes.data) ? analysesRes.data : []).filter(
          (item) => [item.resume_name, item.job_role].filter(Boolean).join(" ").toLowerCase().includes(lower)
        )
        setAnalyses(filteredAnalyses)
      } catch {
        if (!cancelled) {
          setCandidates([])
          setAnalyses([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchResults()
    return () => {
      cancelled = true
    }
  }, [q])

  const groupedSkills = useMemo(() => {
    const count = new Map()
    candidates.forEach((item) => {
      ;(item.skills || []).forEach((skill) => {
        const key = String(skill || "").trim()
        if (!key) return
        count.set(key, (count.get(key) || 0) + 1)
      })
    })
    return [...count.entries()].map(([name, total]) => ({ name, total })).slice(0, 12)
  }, [candidates])

  const hasResults = candidates.length > 0 || analyses.length > 0 || groupedSkills.length > 0

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <p className="page-eyebrow">Search</p>
        <h2 className="page-title mt-1">Search Results</h2>
        <p className="page-subtitle mt-1">
          {q ? (
            <>
              Showing matches for <span className="font-medium text-theme-text">“{q}”</span>
            </>
          ) : (
            "Enter a query in the top search bar to find resumes, roles, or skills."
          )}
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card p-5"><div className="skeleton h-40 w-full" /></div>
          ))}
        </div>
      ) : !q || !hasResults ? (
        <div className="card p-8">
          <EmptyState
            icon={Search}
            title="No results found"
            description={
              q
                ? `No candidates, resumes, or skills matched “${q}”.`
                : "Try searching by resume name, job role, or skill."
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="card p-5">
            <h3 className="text-[14px] font-semibold text-theme-text mb-3">
              Candidates ({candidates.length})
            </h3>
            {candidates.length === 0 ? (
              <p className="text-[13px] text-theme-textSecondary">No matching candidates.</p>
            ) : (
              <ul className="divide-y divide-theme-border">
                {candidates.slice(0, 8).map((item) => (
                  <li key={`c-${item.id}`} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <User size={14} className="text-theme-textSecondary shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-theme-text truncate">{item.name}</p>
                        <p className="text-[11px] text-theme-textSecondary truncate">{item.role || "General"}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/results/${item.id}`)}
                      className="text-theme-accentText hover:underline text-[12px] shrink-0"
                    >
                      <ArrowRight size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card p-5">
            <h3 className="text-[14px] font-semibold text-theme-text mb-3">
              Resumes ({analyses.length})
            </h3>
            {analyses.length === 0 ? (
              <p className="text-[13px] text-theme-textSecondary">No matching resumes.</p>
            ) : (
              <ul className="divide-y divide-theme-border">
                {analyses.slice(0, 8).map((item) => (
                  <li key={`r-${item.id}`} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText size={14} className="text-theme-accent shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-theme-text truncate">{item.resume_name}</p>
                        <p className="text-[11px] text-theme-textSecondary truncate">{item.job_role || "General"}</p>
                      </div>
                    </div>
                    <span className="badge tabular-nums shrink-0">{item.ats_score ?? 0}%</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card p-5">
            <h3 className="text-[14px] font-semibold text-theme-text mb-3">
              Skills ({groupedSkills.length})
            </h3>
            {groupedSkills.length === 0 ? (
              <p className="text-[13px] text-theme-textSecondary">No matching skills.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {groupedSkills.map((item) => (
                  <span key={`s-${item.name}`} className="badge badge-accent capitalize">
                    {item.name} ({item.total})
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
