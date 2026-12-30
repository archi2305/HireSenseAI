import { useEffect, useState } from "react"
import axios from "axios"
import { useNavigate } from "react-router-dom"
import { BarChart3, Upload } from "lucide-react"
import AnalyticsCharts from "../components/AnalyticsCharts"
import EmptyState from "../components/EmptyState"
import { API_BASE_URL } from "../services/api"

export default function Analytics() {
  const navigate = useNavigate()
  const [overview, setOverview] = useState(null)
  const [skills, setSkills] = useState([])
  const [scoreBuckets, setScoreBuckets] = useState([])
  const [trend, setTrend] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const fetchAnalytics = async () => {
      setLoading(true)
      try {
        const [overviewRes, skillsRes, scoresRes, trendRes] = await Promise.all([
          axios.get(`${API_BASE_URL}/analytics/overview`),
          axios.get(`${API_BASE_URL}/analytics/skills`),
          axios.get(`${API_BASE_URL}/analytics/scores`),
          axios.get(`${API_BASE_URL}/analytics/trend`),
        ])
        if (cancelled) return
        setOverview(overviewRes.data || {})
        setSkills(Array.isArray(skillsRes.data) ? skillsRes.data : [])
        setScoreBuckets(Array.isArray(scoresRes.data) ? scoresRes.data : [])
        setTrend(Array.isArray(trendRes.data) ? trendRes.data : [])
      } catch {
        if (!cancelled) {
          setOverview(null)
          setSkills([])
          setScoreBuckets([])
          setTrend([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchAnalytics()
    return () => {
      cancelled = true
    }
  }, [])

  const totalResumes = Number(overview?.total_resumes || 0)

  return (
    <div className="mx-auto max-w-[1360px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="page-eyebrow">Intelligence</p>
          <h2 className="page-title mt-1">ATS Analytics</h2>
          <p className="page-subtitle mt-1">
            Score distribution, submission velocity, and skill frequency across all analyzed resumes.
          </p>
        </div>
        <button type="button" onClick={() => navigate("/analyzer")} className="btn btn-primary w-fit">
          <Upload size={15} />
          Analyze Resume
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card p-5"><div className="skeleton h-16 w-full" /></div>
            ))}
          </div>
          <div className="card p-5"><div className="skeleton h-64 w-full" /></div>
        </div>
      ) : totalResumes === 0 ? (
        <div className="card p-8">
          <EmptyState
            icon={BarChart3}
            title="No analytics data yet"
            description="Upload and analyze resumes to view ATS trends and skill insights."
            action={
              <button type="button" onClick={() => navigate("/analyzer")} className="btn btn-primary">
                <Upload size={14} />
                Upload Resume
              </button>
            }
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="card p-5">
              <p className="text-[12px] font-medium text-theme-textSecondary">Average ATS Score</p>
              <p className="mt-2 text-[28px] font-semibold text-theme-text tabular-nums">
                {Math.round(overview?.avg_score || 0)}%
              </p>
            </div>
            <div className="card p-5">
              <p className="text-[12px] font-medium text-theme-textSecondary">Strong Matches (80%+)</p>
              <p className="mt-2 text-[28px] font-semibold text-theme-text tabular-nums">
                {overview?.recent_matches ?? 0}
              </p>
            </div>
            <div className="card p-5">
              <p className="text-[12px] font-medium text-theme-textSecondary">Total Resumes Analyzed</p>
              <p className="mt-2 text-[28px] font-semibold text-theme-text tabular-nums">
                {totalResumes}
              </p>
            </div>
          </div>

          <AnalyticsCharts trend={trend} scores={scoreBuckets} skills={skills} showSkills />
        </>
      )}
    </div>
  )
}
