import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Download,
  FilePenLine,
  RefreshCw,
  Clipboard,
  FileSearch,
  MessageSquareQuote,
  Upload,
  Check,
  X,
} from "lucide-react"
import toast from "react-hot-toast"
import { useAnalysis } from "../context/AnalysisContext"
import { API_BASE_URL } from "../services/api"
import {
  fetchAnalysisById,
  improveBullet,
  generateCoverLetter,
  recalculateScore,
  generateInterviewQuestions,
  runAtsFormatCheck,
  improveResumeOneClick,
} from "../services/analysisService"
import EmptyState from "../components/EmptyState"

function normalizeList(value) {
  if (!value) return []
  if (Array.isArray(value)) return value.filter(Boolean)
  if (typeof value === "string") {
    return value
      .split(/\n|,/)
      .map((item) => item.trim().replace(/^-\s*/, ""))
      .filter(Boolean)
  }
  return []
}

const ROLE_OPTIONS = [
  "Backend Developer",
  "Frontend Developer",
  "Full Stack Developer",
  "Mobile App Developer",
  "Data Analyst",
  "Machine Learning Engineer",
  "DevOps Engineer",
  "UI/UX Designer",
  "Cloud Engineer",
  "Software Engineer",
]

function getScoreMeta(score) {
  if (score >= 80) return { label: "Strong match", color: "var(--success)", badge: "badge-success" }
  if (score >= 60) return { label: "Moderate match", color: "var(--warning)", badge: "badge-warning" }
  return { label: "Needs improvement", color: "var(--error)", badge: "badge-error" }
}

export default function Results() {
  const navigate = useNavigate()
  const { id } = useParams()
  const { analysisResult, analysisInput, uploadedResume, history, recordAnalysis } = useAnalysis()

  const [activeResult, setActiveResult] = useState(analysisResult)
  const [loadingReport, setLoadingReport] = useState(false)
  const [smartSuggestions, setSmartSuggestions] = useState([])
  const [improvingIndex, setImprovingIndex] = useState(-1)
  const [coverLetter, setCoverLetter] = useState("")
  const [coverLoading, setCoverLoading] = useState(false)
  const [coverTone, setCoverTone] = useState("formal")
  const [coverParagraphs, setCoverParagraphs] = useState(4)
  const [selectedRole, setSelectedRole] = useState("")
  const [recalcLoading, setRecalcLoading] = useState(false)
  const [interviewQuestions, setInterviewQuestions] = useState(null)
  const [interviewLoading, setInterviewLoading] = useState(false)
  const [atsFormatResult, setAtsFormatResult] = useState(null)
  const [formatLoading, setFormatLoading] = useState(false)
  const [improvedResumePack, setImprovedResumePack] = useState(null)
  const [improveResumeLoading, setImproveResumeLoading] = useState(false)

  useEffect(() => {
    const analysisId = id ? String(id) : ""
    if (!analysisId) return

    const existing = history.find((item) => String(item.id) === analysisId && Array.isArray(item.matched_skills))
    if (existing) {
      setActiveResult(existing)
      return
    }

    let cancelled = false
    const load = async () => {
      setLoadingReport(true)
      const fetched = await fetchAnalysisById(analysisId)
      if (!cancelled) {
        if (fetched) {
          setActiveResult(fetched)
          recordAnalysis(fetched)
        }
        setLoadingReport(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [id, history, recordAnalysis])

  useEffect(() => {
    if (!activeResult) {
      setSmartSuggestions([])
      return
    }
    setSelectedRole(activeResult?.job_role || analysisInput.role || "Software Engineer")
    const fromApi = Array.isArray(activeResult.ai_suggestions) ? activeResult.ai_suggestions : []
    if (fromApi.length > 0) {
      setSmartSuggestions(fromApi.slice(0, 3))
      return
    }
    const fallbackTips = normalizeList(activeResult?.suggestions)
      .slice(0, 2)
      .map((item) => ({
        original: item.replace(/^Add\s+/i, "Worked on "),
        improved: `${item}. Quantified measurable outcomes to highlight impact.`,
        tips: ["Add measurable results", "Start with an action verb", "Reference relevant tools"],
      }))
    setSmartSuggestions(fallbackTips)
  }, [activeResult, analysisInput.role])

  const data = useMemo(() => {
    const matchedSkills = normalizeList(
      activeResult?.matched_skills || activeResult?.skills_detected || activeResult?.skills
    )
    const missingSkills = normalizeList(activeResult?.missing_skills)
    const suggestedRoles = normalizeList(activeResult?.suggested_roles)
    const improvementList = normalizeList(activeResult?.suggestions || activeResult?.improvements)
    return {
      matchedSkills,
      missingSkills,
      suggestedRoles,
      improvementList:
        improvementList.length > 0
          ? improvementList
          : missingSkills.length > 0
          ? missingSkills.map((skill) => `Add concrete evidence of ${skill}`)
          : ["Highlight measurable achievements and project outcomes"],
    }
  }, [activeResult])

  if (loadingReport && !activeResult) {
    return (
      <div className="mx-auto max-w-[1280px] space-y-5 p-4 sm:p-6 lg:p-8">
        <div className="skeleton h-20 w-full" />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="skeleton h-40 w-full" />
          <div className="skeleton h-40 w-full md:col-span-2" />
        </div>
      </div>
    )
  }

  if (!activeResult) {
    return (
      <div className="mx-auto max-w-[820px] p-4 sm:p-6 lg:p-8">
        <div className="card p-10">
          <EmptyState
            icon={FileSearch}
            title="Report not found"
            description="No analysis report is available for this link. Upload a resume to generate a new ATS report."
            action={
              <button type="button" onClick={() => navigate("/analyzer")} className="btn btn-primary">
                <Upload size={14} />
                Analyze Resume
              </button>
            }
          />
        </div>
      </div>
    )
  }

  const atsScore = Number(activeResult?.ats_score ?? activeResult?.score ?? 0)
  const scoreMeta = getScoreMeta(atsScore)
  const scoreBreakdown = {
    skills: Math.round(Number(activeResult?.score_breakdown?.skills ?? Math.max(0, Math.min(100, atsScore)))),
    experience: Math.round(Number(activeResult?.score_breakdown?.experience ?? Math.max(0, Math.min(100, atsScore - 4)))),
    projects: Math.round(Number(activeResult?.score_breakdown?.projects ?? Math.max(0, Math.min(100, atsScore - 2)))),
    formatting: Math.round(Number(activeResult?.score_breakdown?.formatting ?? Math.max(0, Math.min(100, atsScore - 3)))),
  }
  const analysisId = activeResult?.id
  const totalSkills = data.matchedSkills.length + data.missingSkills.length
  const skillCoverage = totalSkills > 0 ? Math.round((data.matchedSkills.length / totalSkills) * 100) : 0

  const handleImproveBullet = async (index) => {
    const target = smartSuggestions[index]
    if (!target) return
    setImprovingIndex(index)
    const improved = await improveBullet({
      bullet: target.original,
      context: selectedRole || "software engineering",
    })
    setSmartSuggestions((prev) => prev.map((item, idx) => (idx === index ? { ...item, ...improved } : item)))
    setImprovingIndex(-1)
    toast.success("Bullet point updated.")
  }

  const handleGenerateCoverLetter = async () => {
    setCoverLoading(true)
    const result = await generateCoverLetter({
      resumeId: analysisId,
      role: selectedRole || activeResult?.job_role,
      jobDescription: analysisInput.jobDescription,
      matchedSkills: data.matchedSkills,
      highlights: data.improvementList,
      tone: coverTone,
      paragraphs: coverParagraphs,
    })
    setCoverLetter(result.cover_letter || "")
    setCoverLoading(false)
    toast.success("Cover letter generated.")
  }

  const handleRoleRecalculate = async () => {
    if (!analysisId || !selectedRole) return
    setRecalcLoading(true)
    const result = await recalculateScore({
      analysisId,
      role: selectedRole,
      jobDescription: analysisInput.jobDescription,
    })
    setRecalcLoading(false)
    if (!result) {
      toast.error("Unable to recalculate score for this resume.")
      return
    }
    const merged = { ...activeResult, ...result, id: analysisId }
    setActiveResult(merged)
    recordAnalysis(merged)
    toast.success(`Recalculated for ${selectedRole}.`)
  }

  const handleGenerateInterviewQuestions = async () => {
    if (!analysisId) return
    setInterviewLoading(true)
    const result = await generateInterviewQuestions({ analysisId, role: selectedRole })
    setInterviewLoading(false)
    setInterviewQuestions(result)
  }

  const handleAtsFormatCheck = async () => {
    if (!analysisId) return
    setFormatLoading(true)
    const result = await runAtsFormatCheck({ analysisId, role: selectedRole })
    setFormatLoading(false)
    setAtsFormatResult(result)
  }

  const handleImproveResumeOneClick = async () => {
    if (!analysisId) return
    setImproveResumeLoading(true)
    const result = await improveResumeOneClick({ analysisId, role: selectedRole })
    setImproveResumeLoading(false)
    setImprovedResumePack(result)
  }

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Link
            to="/history"
            className="mb-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-theme-textSecondary hover:text-theme-text transition-colors"
          >
            <ArrowLeft size={14} />
            Back to history
          </Link>
          <h2 className="page-title">ATS Score Report</h2>
          <p className="page-subtitle mt-1">
            {activeResult?.resume_name || uploadedResume?.name || "Resume"} · Target role:{" "}
            <span className="font-medium text-theme-text">
              {activeResult?.job_role || analysisInput.role || "General"}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            className="input w-auto min-w-[180px]"
            aria-label="Target role for recalculation"
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
          >
            {ROLE_OPTIONS.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleRoleRecalculate}
            disabled={recalcLoading}
            className="btn btn-secondary"
          >
            <RefreshCw size={14} className={recalcLoading ? "animate-spin" : ""} />
            {recalcLoading ? "Recalculating..." : "Recalculate"}
          </button>
          {analysisId && (
            <a
              className="btn btn-secondary"
              href={`${API_BASE_URL}/download/${analysisId}`}
              target="_blank"
              rel="noreferrer"
            >
              <Download size={14} />
              Download
            </a>
          )}
          <button
            type="button"
            onClick={() => navigate("/analyzer")}
            className="btn btn-primary"
          >
            <Upload size={14} />
            Analyze New
          </button>
        </div>
      </div>

      {/* Score Overview */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="card p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-theme-textSecondary">Overall ATS Score</span>
            <span className={`badge ${scoreMeta.badge}`}>{scoreMeta.label}</span>
          </div>
          <div className="my-5 flex items-baseline gap-1.5">
            <span
              className="text-[52px] font-semibold tracking-tight leading-none tabular-nums"
              style={{ color: scoreMeta.color }}
            >
              {atsScore}
            </span>
            <span className="text-[20px] font-medium text-theme-textSecondary">/ 100</span>
          </div>
          <div className="h-2 w-full rounded-full bg-theme-surfaceMuted overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.max(2, Math.min(100, atsScore))}%`, backgroundColor: scoreMeta.color }}
            />
          </div>
          <p className="mt-3 text-[12px] text-theme-textSecondary">
            JD Keyword Match: <span className="font-medium text-theme-text tabular-nums">{activeResult?.jd_match?.match_percent ?? atsScore}%</span>
          </p>
        </div>

        <div className="card p-6 lg:col-span-2">
          <h3 className="text-[14px] font-semibold text-theme-text">Score Breakdown</h3>
          <p className="text-[12px] text-theme-textSecondary mb-5">
            Performance across core evaluation categories
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {Object.entries(scoreBreakdown).map(([key, value]) => (
              <div key={key} className="rounded-lg border border-theme-border bg-theme-bg p-3.5">
                <div className="flex items-center justify-between text-[13px] mb-2">
                  <span className="capitalize font-medium text-theme-text">{key}</span>
                  <span className="font-semibold text-theme-text tabular-nums">{value}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-theme-surfaceMuted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-theme-accent transition-all duration-300"
                    style={{ width: `${Math.max(4, Math.min(100, value))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Skill Gap Analysis */}
      <div className="card p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-5">
          <div>
            <h3 className="text-[15px] font-semibold text-theme-text">Skill Gap Analysis</h3>
            <p className="text-[12px] text-theme-textSecondary">
              Comparison of detected resume skills against target role requirements
            </p>
          </div>
          <span className="badge badge-accent w-fit tabular-nums">
            {skillCoverage}% skill coverage ({data.matchedSkills.length}/{totalSkills || 0})
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-lg border border-theme-border bg-theme-bg p-4">
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle2 size={16} className="text-[var(--success)]" />
              <h4 className="text-[13px] font-semibold text-theme-text">
                Matched Skills ({data.matchedSkills.length})
              </h4>
            </div>
            {data.matchedSkills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {data.matchedSkills.map((skill) => (
                  <span key={skill} className="badge badge-success capitalize">
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-theme-textSecondary">No matched skills detected.</p>
            )}
          </div>

          <div className="rounded-lg border border-theme-border bg-theme-bg p-4">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle size={16} className="text-[var(--warning)]" />
              <h4 className="text-[13px] font-semibold text-theme-text">
                Missing Skills ({data.missingSkills.length})
              </h4>
            </div>
            {data.missingSkills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {data.missingSkills.map((skill) => (
                  <span key={skill} className="badge badge-error capitalize">
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-theme-textSecondary">No critical skill gaps detected.</p>
            )}
          </div>
        </div>
      </div>

      {/* Recommendations + Before/After Bullet Rewrites */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[14px] font-semibold text-theme-text">Actionable Recommendations</h3>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(data.improvementList.join("\n"))
                toast.success("Recommendations copied.")
              }}
              className="btn btn-ghost px-2.5 py-1.5 text-[12px]"
            >
              <Clipboard size={13} />
              Copy
            </button>
          </div>
          <ul className="space-y-2.5">
            {data.improvementList.map((tip, i) => (
              <li
                key={`${tip}-${i}`}
                className="flex items-start gap-2.5 rounded-lg border border-theme-border bg-theme-bg px-3.5 py-2.5 text-[13px] text-theme-text"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-theme-accent" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card p-6">
          <h3 className="text-[14px] font-semibold text-theme-text mb-4">
            Bullet Point Improvements
          </h3>
          {smartSuggestions.length === 0 ? (
            <p className="text-[13px] text-theme-textSecondary">No bullet suggestions available.</p>
          ) : (
            <div className="space-y-3">
              {smartSuggestions.map((item, idx) => (
                <div
                  key={`${item.original}-${idx}`}
                  className="rounded-lg border border-theme-border bg-theme-bg p-4 space-y-2.5"
                >
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-theme-textSecondary">
                      Before
                    </p>
                    <p className="mt-0.5 text-[13px] text-theme-textSecondary">{item.original}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--success)]">
                      After
                    </p>
                    <p className="mt-0.5 text-[13px] font-medium text-theme-text">{item.improved}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleImproveBullet(idx)}
                    disabled={improvingIndex === idx}
                    className="btn btn-secondary w-full py-2 text-[12px]"
                  >
                    {improvingIndex === idx ? "Rewriting..." : "Rewrite bullet"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tools grid: Parser, Format Check, Interview Questions, One-click Improver */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card p-6 space-y-3">
          <div className="flex items-center gap-2">
            <FileSearch size={16} className="text-theme-accent" />
            <h3 className="text-[14px] font-semibold text-theme-text">Parsed Resume Summary</h3>
          </div>
          <div className="space-y-2 text-[13px]">
            <p className="text-theme-textSecondary">
              Candidate:{" "}
              <span className="font-medium text-theme-text">
                {activeResult?.parsed_sections?.name || "Not detected"}
              </span>
            </p>
            <p className="text-theme-textSecondary">
              Experience:{" "}
              <span className="text-theme-text">
                {activeResult?.parsed_sections?.experience_extracted || "Not extracted"}
              </span>
            </p>
            <div>
              <p className="text-theme-textSecondary mb-1">Extracted skills:</p>
              <p className="text-theme-text">
                {(activeResult?.parsed_sections?.skills_extracted || data.matchedSkills).slice(0, 12).join(", ") || "None extracted"}
              </p>
            </div>
            {(activeResult?.parsed_sections?.projects_extracted || []).length > 0 && (
              <div>
                <p className="text-theme-textSecondary mb-1">Projects:</p>
                <ul className="list-disc pl-5 space-y-1 text-[12px] text-theme-text">
                  {activeResult.parsed_sections.projects_extracted.slice(0, 3).map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquareQuote size={16} className="text-theme-accent" />
              <h3 className="text-[14px] font-semibold text-theme-text">Interview Preparation</h3>
            </div>
            <button
              type="button"
              onClick={handleGenerateInterviewQuestions}
              disabled={interviewLoading}
              className="btn btn-secondary px-3 py-1.5 text-[12px]"
            >
              {interviewLoading ? "Generating..." : "Generate Questions"}
            </button>
          </div>
          {interviewQuestions ? (
            <div className="space-y-3">
              {["hr", "technical", "project_based"].map((group) => (
                <div key={group}>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-theme-textSecondary mb-1">
                    {group.replace("_", " ")}
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-[13px] text-theme-text">
                    {(interviewQuestions[group] || []).map((q) => (
                      <li key={q}>{q}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-theme-textSecondary">
              Generate tailored HR, technical, and project interview questions based on this resume.
            </p>
          )}
        </div>

        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-semibold text-theme-text">ATS Format Check</h3>
            <button
              type="button"
              onClick={handleAtsFormatCheck}
              disabled={formatLoading}
              className="btn btn-secondary px-3 py-1.5 text-[12px]"
            >
              {formatLoading ? "Checking..." : "Run Check"}
            </button>
          </div>
          {atsFormatResult ? (
            <div className="space-y-3">
              {atsFormatResult.checks && Object.keys(atsFormatResult.checks).length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(atsFormatResult.checks).map(([key, passed]) => (
                    <div
                      key={key}
                      className="flex items-center gap-2 rounded-lg border border-theme-border bg-theme-bg px-3 py-2 text-[12px]"
                    >
                      {passed ? (
                        <Check size={14} className="text-[var(--success)]" />
                      ) : (
                        <X size={14} className="text-[var(--error)]" />
                      )}
                      <span className="capitalize text-theme-text">{key.replace(/^has_/, "").replace(/_/g, " ")}</span>
                    </div>
                  ))}
                </div>
              )}
              {(atsFormatResult.issues || []).length === 0 ? (
                <p className="text-[13px] text-[var(--success)]">No major formatting issues found.</p>
              ) : (
                <ul className="list-disc pl-5 space-y-1 text-[13px] text-theme-textSecondary">
                  {atsFormatResult.issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-theme-textSecondary">
              Verify that essential resume sections (Summary, Experience, Projects, Skills, Education) are ATS-readable.
            </p>
          )}
        </div>

        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-semibold text-theme-text">Bullet Rewrite Pack</h3>
            <button
              type="button"
              onClick={handleImproveResumeOneClick}
              disabled={improveResumeLoading}
              className="btn btn-secondary px-3 py-1.5 text-[12px]"
            >
              {improveResumeLoading ? "Improving..." : "Improve Bullets"}
            </button>
          </div>
          {improvedResumePack?.improved_bullets?.length ? (
            <div className="space-y-3">
              <ul className="space-y-2">
                {improvedResumePack.improved_bullets.slice(0, 4).map((b, idx) => (
                  <li key={`${b}-${idx}`} className="rounded-lg border border-theme-border bg-theme-bg p-2.5 text-[12px] text-theme-text">
                    {b}
                  </li>
                ))}
              </ul>
              <a
                className="btn btn-secondary w-fit text-[12px]"
                href={`data:text/plain;charset=utf-8,${encodeURIComponent(improvedResumePack.improved_bullets.join("\n"))}`}
                download={`improved-resume-${analysisId || "draft"}.txt`}
              >
                <Download size={13} />
                Download improved bullets
              </a>
            </div>
          ) : (
            <p className="text-[13px] text-theme-textSecondary">
              Rewrite key resume bullets with stronger action verbs and measurable framing.
            </p>
          )}
        </div>
      </div>

      {/* Cover Letter Generator */}
      <div className="card p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <FilePenLine size={16} className="text-theme-accent" />
            <div>
              <h3 className="text-[14px] font-semibold text-theme-text">Cover Letter Draft</h3>
              <p className="text-[12px] text-theme-textSecondary">
                Generate a tailored draft directly from this analysis report
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              className="input w-auto"
              aria-label="Cover letter tone"
              value={coverTone}
              onChange={(e) => setCoverTone(e.target.value)}
            >
              <option value="formal">Formal</option>
              <option value="confident">Confident</option>
            </select>
            <select
              className="input w-auto"
              aria-label="Paragraph count"
              value={coverParagraphs}
              onChange={(e) => setCoverParagraphs(Number(e.target.value))}
            >
              <option value={3}>3 paragraphs</option>
              <option value={4}>4 paragraphs</option>
              <option value={5}>5 paragraphs</option>
            </select>
            <button
              type="button"
              onClick={handleGenerateCoverLetter}
              disabled={coverLoading}
              className="btn btn-primary"
            >
              {coverLoading ? "Generating..." : "Generate Draft"}
            </button>
          </div>
        </div>

        {coverLetter && (
          <div className="space-y-3 border-t border-theme-border pt-4">
            <pre className="whitespace-pre-wrap rounded-lg border border-theme-border bg-theme-bg p-4 font-sans text-[13px] leading-relaxed text-theme-text">
              {coverLetter}
            </pre>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn btn-secondary text-[12px]"
                onClick={async () => {
                  await navigator.clipboard.writeText(coverLetter)
                  toast.success("Cover letter copied.")
                }}
              >
                <Clipboard size={13} />
                Copy text
              </button>
              <a
                className="btn btn-secondary text-[12px]"
                href={`data:text/plain;charset=utf-8,${encodeURIComponent(coverLetter)}`}
                download={`cover-letter-${analysisId || "draft"}.txt`}
              >
                <Download size={13} />
                Download .txt
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
