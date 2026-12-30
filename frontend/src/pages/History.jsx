import { useEffect, useMemo, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { ArrowRight, FileText, Search, Upload, Trash2, ChevronLeft, ChevronRight } from "lucide-react"
import toast from "react-hot-toast"
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts"
import { useAnalysis } from "../context/AnalysisContext"
import { useTheme } from "../context/ThemeContext"
import { fetchAnalysesHistory, deleteAnalysis } from "../services/analysisService"
import ConfirmModal from "../components/ConfirmModal"
import EmptyState from "../components/EmptyState"

const PAGE_SIZE = 10

function scoreBadge(score) {
  if (score >= 80) return "badge-success"
  if (score >= 60) return "badge-warning"
  return "badge-error"
}

function formatDate(value) {
  if (!value) return "—"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return String(value)
  return parsed.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
}

function History() {
  const navigate = useNavigate()
  const { theme } = useTheme()
  const isDark = theme === "dark"
  const [searchParams] = useSearchParams()
  const initialQuery = searchParams.get("q") || ""
  const { setHistory } = useAnalysis()

  const [analyses, setAnalyses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState(initialQuery)
  const [minScore, setMinScore] = useState("")
  const [sortBy, setSortBy] = useState("date_desc")
  const [page, setPage] = useState(1)
  const [compareA, setCompareA] = useState("")
  const [compareB, setCompareB] = useState("")
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setSearch(initialQuery)
    setPage(1)
  }, [initialQuery])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError("")
      try {
        const params = { sort: sortBy }
        if (minScore !== "") params.min_score = Number(minScore)
        const records = await fetchAnalysesHistory(params)
        if (!cancelled) {
          setAnalyses(records)
          setHistory(records)
          setPage(1)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to fetch analysis history.")
          toast.error(err.message || "Unable to fetch analysis history.")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [setHistory, sortBy, minScore])

  const filteredAnalyses = useMemo(() => {
    if (!search.trim()) return analyses
    const q = search.toLowerCase()
    return analyses.filter((item) =>
      [item?.resume_name, item?.job_role, item?.id, `${item?.ats_score ?? ""}`]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    )
  }, [analyses, search])

  const totalPages = Math.max(1, Math.ceil(filteredAnalyses.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paginatedAnalyses = useMemo(
    () => filteredAnalyses.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredAnalyses, safePage]
  )

  const trendData = useMemo(
    () =>
      [...analyses]
        .sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0))
        .map((item, idx) => ({
          name: `#${idx + 1}`,
          score: Number(item.ats_score || 0),
        })),
    [analyses]
  )

  const compareResult = useMemo(() => {
    const first = analyses.find((item) => String(item.id) === String(compareA))
    const second = analyses.find((item) => String(item.id) === String(compareB))
    if (!first || !second) return null
    const delta = Number(second.ats_score || 0) - Number(first.ats_score || 0)
    return { first, second, delta }
  }, [analyses, compareA, compareB])

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteAnalysis(deleteTarget.id)
      const next = analyses.filter((item) => item.id !== deleteTarget.id)
      setAnalyses(next)
      setHistory(next)
      setDeleteTarget(null)
      toast.success("Analysis removed.")
    } catch (err) {
      toast.error(err.message || "Failed to delete analysis.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="mx-auto max-w-[1360px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="page-eyebrow">History</p>
          <h2 className="page-title mt-1">Analysis History</h2>
          <p className="page-subtitle mt-1">
            Review past estimated ATS reports, filter by score, sort results, and compare revisions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px]">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-theme-textSecondary" />
            <input
              className="input pl-9"
              placeholder="Search resumes or roles..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <select
            className="input w-auto"
            aria-label="Filter by minimum score"
            value={minScore}
            onChange={(e) => setMinScore(e.target.value)}
          >
            <option value="">All scores</option>
            <option value="80">80%+ only</option>
            <option value="60">60%+ only</option>
          </select>
          <select
            className="input w-auto"
            aria-label="Sort analyses"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="date_desc">Newest first</option>
            <option value="date_asc">Oldest first</option>
            <option value="score_desc">Highest score</option>
            <option value="score_asc">Lowest score</option>
            <option value="name_asc">Name (A–Z)</option>
          </select>
          <button type="button" onClick={() => navigate("/analyzer")} className="btn btn-primary">
            <Upload size={15} />
            New Analysis
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-[var(--error-border)] bg-[var(--error-soft)] px-4 py-3 text-[13px] text-[var(--error)]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h3 className="text-[14px] font-semibold text-theme-text">Estimated ATS Score Trend</h3>
          <p className="text-[12px] text-theme-textSecondary mb-4">Chronological progression across analyses</p>
          {trendData.length === 0 ? (
            <EmptyState
              title="Not enough data to plot"
              description="Analyze resumes to visualize your score trend."
            />
          ) : (
            <div style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke={isDark ? "#2E2E38" : "#E4E4E7"} />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: isDark ? "#A1A1AA" : "#71717A", fontSize: 11 }} />
                  <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: isDark ? "#A1A1AA" : "#71717A", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? "#1C1C22" : "#FFFFFF",
                      borderColor: isDark ? "#2E2E38" : "#E4E4E7",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    formatter={(val) => [`${val}%`, "Est. ATS Score"]}
                  />
                  <Line type="monotone" dataKey="score" stroke="#9575CD" strokeWidth={2.5} dot={{ r: 3, fill: "#9575CD" }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card p-5 flex flex-col">
          <h3 className="text-[14px] font-semibold text-theme-text">Compare Revisions</h3>
          <p className="text-[12px] text-theme-textSecondary mb-4">Check score change between two analyses</p>
          <div className="space-y-3">
            <div>
              <label className="label">Baseline resume</label>
              <select className="input" value={compareA} onChange={(e) => setCompareA(e.target.value)}>
                <option value="">Select baseline</option>
                {analyses.map((item) => (
                  <option key={`old-${item.id}`} value={item.id}>
                    #{item.id} · {item.resume_name} ({item.ats_score}%)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Updated resume</label>
              <select className="input" value={compareB} onChange={(e) => setCompareB(e.target.value)}>
                <option value="">Select updated</option>
                {analyses.map((item) => (
                  <option key={`new-${item.id}`} value={item.id}>
                    #{item.id} · {item.resume_name} ({item.ats_score}%)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {compareResult ? (
            <div className="mt-4 rounded-lg border border-theme-border bg-theme-bg p-3.5">
              <p className="text-[12px] text-theme-textSecondary">Score difference</p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-[13px] font-medium text-theme-text tabular-nums">
                  {compareResult.first.ats_score}% → {compareResult.second.ats_score}%
                </span>
                <span
                  className={`badge tabular-nums ${
                    compareResult.delta > 0
                      ? "badge-success"
                      : compareResult.delta < 0
                      ? "badge-error"
                      : ""
                  }`}
                >
                  {compareResult.delta >= 0 ? "+" : ""}
                  {compareResult.delta.toFixed(0)} pts
                </span>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-[12px] text-theme-textSecondary">
              Select two analyses above to compare their estimated ATS scores.
            </p>
          )}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-theme-border px-5 py-4">
          <h3 className="text-[14px] font-semibold text-theme-text">
            All Analyses ({filteredAnalyses.length})
          </h3>
          {totalPages > 1 && (
            <span className="text-[12px] text-theme-textSecondary">
              Page {safePage} of {totalPages}
            </span>
          )}
        </div>

        {loading ? (
          <div className="p-5 space-y-3">{[1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-10 w-full" />)}</div>
        ) : paginatedAnalyses.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={search || minScore ? "No matching analyses" : "No analysis history yet"}
            description={
              search || minScore
                ? "Try clearing your search or score filter."
                : "Upload your first resume to begin tracking analysis reports."
            }
            action={
              !search && !minScore && (
                <button type="button" onClick={() => navigate("/analyzer")} className="btn btn-primary">
                  <Upload size={14} /> Upload Resume
                </button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="saas-table">
              <thead>
                <tr>
                  <th>Resume</th>
                  <th>Target Role</th>
                  <th>Est. ATS</th>
                  <th>Date</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedAnalyses.map((item) => {
                  const score = Number(item.ats_score ?? 0)
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText size={15} className="text-theme-accent shrink-0" />
                          <span className="font-medium truncate max-w-[260px]">
                            {item.resume_name || "Untitled Resume"}
                          </span>
                        </div>
                      </td>
                      <td className="text-theme-textSecondary">{item.job_role || "General"}</td>
                      <td><span className={`badge tabular-nums ${scoreBadge(score)}`}>{score}%</span></td>
                      <td className="text-theme-textSecondary whitespace-nowrap">{formatDate(item.date || item.created_at)}</td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/results/${item.id}`)}
                            className="btn btn-secondary px-3 py-1.5 text-[12px]"
                          >
                            Open <ArrowRight size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`Delete ${item.resume_name}`}
                            className="btn btn-ghost px-2 py-1.5 text-theme-textSecondary hover:text-[var(--error)]"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-theme-border px-5 py-3">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn btn-secondary px-3 py-1.5 text-[12px]"
            >
              <ChevronLeft size={14} /> Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn btn-secondary px-3 py-1.5 text-[12px]"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete analysis"
        description={`Remove “${deleteTarget?.resume_name || "this record"}” permanently from your history?`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  )
}

export default History
