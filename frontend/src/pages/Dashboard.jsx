import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import axios from "axios"
import {
  FileText,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  Upload,
  FilePenLine,
  MessageSquare,
  ArrowRight,
  BarChart3,
  Lightbulb,
} from "lucide-react"
import AnalyticsCharts from "../components/AnalyticsCharts"
import EmptyState from "../components/EmptyState"
import { API_BASE_URL } from "../services/api"
import { useAnalysis } from "../context/AnalysisContext"

function scoreBadgeClass(score) {
  if (score >= 80) return "badge-success"
  if (score >= 60) return "badge-warning"
  return "badge-error"
}

function formatDate(dateString) {
  if (!dateString) return "—"
  const parsed = new Date(dateString)
  if (Number.isNaN(parsed.getTime())) return String(dateString)
  return parsed.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { setHistory } = useAnalysis()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [overview, setOverview] = useState({ total_resumes: 0, avg_score: 0, recent_matches: 0 })
  const [trend, setTrend] = useState([])
  const [scores, setScores] = useState([])
  const [skills, setSkills] = useState([])
  const [candidates, setCandidates] = useState([])
  const [analyses, setAnalyses] = useState([])

  useEffect(() => {
    let cancelled = false

    const loadDashboard = async () => {
      setLoading(true)
      setError(null)
      try {
        const [overviewRes, trendRes, scoresRes, skillsRes, candidatesRes, analysesRes] =
          await Promise.all([
            axios.get(`${API_BASE_URL}/analytics/overview`),
            axios.get(`${API_BASE_URL}/analytics/trend`),
            axios.get(`${API_BASE_URL}/analytics/scores`),
            axios.get(`${API_BASE_URL}/analytics/skills`),
            axios.get(`${API_BASE_URL}/candidates`),
            axios.get(`${API_BASE_URL}/analyses`),
          ])

        if (cancelled) return

        setOverview({
          total_resumes: Number(overviewRes.data?.total_resumes ?? 0),
          avg_score: Number(overviewRes.data?.avg_score ?? 0),
          recent_matches: Number(overviewRes.data?.recent_matches ?? 0),
        })
        setTrend(Array.isArray(trendRes.data) ? trendRes.data : [])
        setScores(Array.isArray(scoresRes.data) ? scoresRes.data : [])
        setSkills(Array.isArray(skillsRes.data) ? skillsRes.data : [])
        setCandidates(Array.isArray(candidatesRes.data) ? candidatesRes.data : [])
        const nextAnalyses = Array.isArray(analysesRes.data) ? analysesRes.data : []
        setAnalyses(nextAnalyses)
        if (nextAnalyses.length > 0) setHistory(nextAnalyses)
      } catch (err) {
        if (!cancelled) {
          console.error("Dashboard load error:", err)
          setError("Unable to load live analytics from the backend API.")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadDashboard()
    return () => {
      cancelled = true
    }
  }, [setHistory])

  // Real matched and missing skills aggregated from backend candidates
  const skillBreakdown = useMemo(() => {
    const matchedMap = new Map()
    const missingMap = new Map()

    candidates.forEach((c) => {
      ;(c.skills || []).forEach((s) => {
        const key = String(s || "").trim().toLowerCase()
        if (key) matchedMap.set(key, (matchedMap.get(key) || 0) + 1)
      })
      ;(c.missing_skills || []).forEach((s) => {
        const key = String(s || "").trim().toLowerCase()
        if (key) missingMap.set(key, (missingMap.get(key) || 0) + 1)
      })
    })

    const topMatched = [...matchedMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({ name, count }))

    const topMissing = [...missingMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({ name, count }))

    return {
      topMatched,
      topMissing,
      uniqueMissingCount: missingMap.size,
      maxMatched: topMatched[0]?.count || 1,
      maxMissing: topMissing[0]?.count || 1,
    }
  }, [candidates])

  // Personalized recommendations derived strictly from actual backend records
  const recommendations = useMemo(() => {
    if (candidates.length === 0) {
      return [
        {
          title: "Analyze your first resume",
          description: "Upload a PDF or DOCX resume to calculate your ATS score and detect skill gaps.",
          actionLabel: "Open Analyzer",
          to: "/analyzer",
        },
      ]
    }

    const items = []
    if (skillBreakdown.topMissing.length > 0) {
      const gapNames = skillBreakdown.topMissing
        .slice(0, 3)
        .map((g) => g.name)
        .join(", ")
      items.push({
        title: "Address top missing skills",
        description: `Across your analyses, the most frequent gaps are: ${gapNames}.`,
        actionLabel: "View Analytics",
        to: "/analytics",
      })
    }

    const lowest = [...candidates].sort((a, b) => (a.ats_score || 0) - (b.ats_score || 0))[0]
    if (lowest && Number(lowest.ats_score || 0) < 80) {
      items.push({
        title: `Improve "${lowest.name}"`,
        description: `Currently scoring ${lowest.ats_score}% for ${lowest.role || "the target role"}. Review missing keywords and rewrite bullet points.`,
        actionLabel: "Open Report",
        to: `/results/${lowest.id}`,
      })
    }

    const highest = [...candidates].sort((a, b) => (b.ats_score || 0) - (a.ats_score || 0))[0]
    if (highest) {
      items.push({
        title: "Draft a tailored cover letter",
        description: `Use your strongest resume (${highest.name}, ${highest.ats_score}%) to generate a role-aligned cover letter.`,
        actionLabel: "Generate Letter",
        to: "/cover-letter",
      })
    }

    return items.slice(0, 3)
  }, [candidates, skillBreakdown])

  const metrics = [
    {
      label: "Total Resumes",
      value: overview.total_resumes,
      hint: "Stored analyses",
      icon: FileText,
      to: "/resumes",
    },
    {
      label: "Average ATS Score",
      value: `${Math.round(overview.avg_score)}%`,
      hint: overview.total_resumes > 0 ? "Mean across all runs" : "No scores yet",
      icon: TrendingUp,
      to: "/analytics",
    },
    {
      label: "Strong Matches (80%+)",
      value: overview.recent_matches,
      hint: "Shortlist-ready resumes",
      icon: CheckCircle2,
      to: "/history",
    },
    {
      label: "Unique Skill Gaps",
      value: skillBreakdown.uniqueMissingCount,
      hint: "Missing skills tracked",
      icon: AlertCircle,
      to: "/analytics",
    },
  ]

  return (
    <div className="mx-auto max-w-[1360px] space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header + Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="page-eyebrow">Overview</p>
          <h2 className="page-title mt-1">Recruitment Intelligence</h2>
          <p className="page-subtitle mt-1">
            Live metrics, ATS score trends, and skill gap insights from your analyzed resumes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/assistant")}
            className="btn btn-secondary"
          >
            <MessageSquare size={15} />
            AI Assistant
          </button>
          <button
            type="button"
            onClick={() => navigate("/cover-letter")}
            className="btn btn-secondary"
          >
            <FilePenLine size={15} />
            Cover Letter
          </button>
          <button
            type="button"
            onClick={() => navigate("/analyzer")}
            className="btn btn-primary"
          >
            <Upload size={15} />
            Analyze Resume
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[var(--error-border)] bg-[var(--error-soft)] px-4 py-3 text-[13px] text-[var(--error)]">
          {error}
        </div>
      )}

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon
          return (
            <button
              key={metric.label}
              type="button"
              onClick={() => navigate(metric.to)}
              className="card card-interactive p-5 text-left"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-medium text-theme-textSecondary">{metric.label}</p>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-theme-accentSoft text-theme-accentText">
                  <Icon size={16} />
                </div>
              </div>
              {loading ? (
                <div className="skeleton mt-3 h-8 w-20" />
              ) : (
                <p className="mt-3 text-[28px] font-semibold tracking-tight text-theme-text tabular-nums leading-none">
                  {metric.value}
                </p>
              )}
              <p className="mt-2 text-[12px] text-theme-textSecondary">{metric.hint}</p>
            </button>
          )
        })}
      </div>

      {/* Charts */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="card p-5">
            <div className="skeleton h-[280px] w-full" />
          </div>
          <div className="card p-5">
            <div className="skeleton h-[280px] w-full" />
          </div>
        </div>
      ) : (
        <AnalyticsCharts trend={trend} scores={scores} skills={skills} showSkills={false} compact />
      )}

      {/* Matched vs Missing Skills Visualization */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-[14px] font-semibold text-theme-text">Top Matched Skills</h3>
              <p className="text-[12px] text-theme-textSecondary">
                Skills consistently present in your resumes
              </p>
            </div>
            <span className="badge badge-success">{skillBreakdown.topMatched.length} shown</span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="skeleton h-6 w-full" />
              ))}
            </div>
          ) : skillBreakdown.topMatched.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No matched skills yet"
              description="Analyze resumes to track your strongest skills."
            />
          ) : (
            <div className="space-y-3">
              {skillBreakdown.topMatched.map((item) => (
                <div key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium capitalize text-theme-text">{item.name}</span>
                    <span className="text-[12px] text-theme-textSecondary tabular-nums">
                      {item.count} {item.count === 1 ? "resume" : "resumes"}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-theme-surfaceMuted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--success)] transition-all duration-300"
                      style={{ width: `${Math.max(8, (item.count / skillBreakdown.maxMatched) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-[14px] font-semibold text-theme-text">Most Missing Skills</h3>
              <p className="text-[12px] text-theme-textSecondary">
                Skill gaps lowering ATS match rates
              </p>
            </div>
            <span className="badge badge-warning">{skillBreakdown.topMissing.length} shown</span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="skeleton h-6 w-full" />
              ))}
            </div>
          ) : skillBreakdown.topMissing.length === 0 ? (
            <EmptyState
              icon={AlertCircle}
              title="No missing skills tracked"
              description="Missing skill gaps from future analyses will appear here."
            />
          ) : (
            <div className="space-y-3">
              {skillBreakdown.topMissing.map((item) => (
                <div key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium capitalize text-theme-text">{item.name}</span>
                    <span className="text-[12px] text-theme-textSecondary tabular-nums">
                      {item.count} {item.count === 1 ? "resume" : "resumes"}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-theme-surfaceMuted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-theme-accent transition-all duration-300"
                      style={{ width: `${Math.max(8, (item.count / skillBreakdown.maxMissing) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Analyses Table + Personalized Recommendations */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="card overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between border-b border-theme-border px-5 py-4">
            <div>
              <h3 className="text-[14px] font-semibold text-theme-text">Recent Analyses</h3>
              <p className="text-[12px] text-theme-textSecondary">Latest resume evaluations</p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/history")}
              className="btn btn-ghost text-[12px]"
            >
              View all
              <ArrowRight size={14} />
            </button>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="skeleton h-10 w-full" />
              ))}
            </div>
          ) : analyses.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No analyses yet"
              description="Upload your first resume in the Analyzer to view ATS scores and history here."
              action={
                <button
                  type="button"
                  onClick={() => navigate("/analyzer")}
                  className="btn btn-primary"
                >
                  <Upload size={14} />
                  Upload Resume
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="saas-table">
                <thead>
                  <tr>
                    <th>Resume</th>
                    <th>Target Role</th>
                    <th>ATS Score</th>
                    <th>Date</th>
                    <th className="text-right">Report</th>
                  </tr>
                </thead>
                <tbody>
                  {analyses.slice(0, 6).map((item) => {
                    const score = Number(item.ats_score ?? 0)
                    return (
                      <tr key={item.id}>
                        <td className="font-medium max-w-[220px] truncate">
                          {item.resume_name || "Untitled Resume"}
                        </td>
                        <td className="text-theme-textSecondary">
                          {item.job_role || "General"}
                        </td>
                        <td>
                          <span className={`badge tabular-nums ${scoreBadgeClass(score)}`}>
                            {score}%
                          </span>
                        </td>
                        <td className="text-theme-textSecondary whitespace-nowrap">
                          {formatDate(item.date || item.created_at)}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => navigate(`/results/${item.id}`)}
                            className="btn btn-secondary px-3 py-1.5 text-[12px]"
                          >
                            Open
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Personalized Recommendations */}
        <div className="card p-5 flex flex-col">
          <div className="mb-4 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-theme-accentSoft text-theme-accentText">
              <Lightbulb size={16} />
            </div>
            <div>
              <h3 className="text-[14px] font-semibold text-theme-text">Recommendations</h3>
              <p className="text-[12px] text-theme-textSecondary">Based on your latest results</p>
            </div>
          </div>

          <div className="flex-1 space-y-3">
            {recommendations.map((rec) => (
              <div
                key={rec.title}
                className="rounded-lg border border-theme-border bg-theme-bg p-3.5"
              >
                <p className="text-[13px] font-medium text-theme-text">{rec.title}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-theme-textSecondary">
                  {rec.description}
                </p>
                <button
                  type="button"
                  onClick={() => navigate(rec.to)}
                  className="mt-2.5 inline-flex items-center gap-1 text-[12px] font-medium text-theme-accentText hover:underline"
                >
                  {rec.actionLabel}
                  <ArrowRight size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
