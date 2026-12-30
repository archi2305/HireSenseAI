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
  Info,
} from "lucide-react"
import toast from "react-hot-toast"
import { useAnalysis } from "../context/AnalysisContext"
import { downloadProtectedFile, extractApiError } from "../services/api"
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
  if (score >= 80) return { label: "Strong alignment", color: "var(--success)", badge: "badge-success" }
  if (score >= 60) return { label: "Moderate alignment", color: "var(--warning)", badge: "badge-warning" }
  return { label: "Needs improvement", color: "var(--error)", badge: "badge-error" }
}

export default function Results() {
  const navigate = useNavigate()
  const { id } = useParams()
  const { analysisResult, analysisInput, uploadedResume, recordAnalysis } = useAnalysis()

  const [activeResult, setActiveResult] = useState(
    analysisResult && String(analysisResult.id) === String(id) ? analysisResult : null
  )
  const [loadingReport, setLoadingReport] = useState(false)
  const [loadError, setLoadError] = useState("")
  const [smartSuggestions, setSmartSuggestions] = useState(
    analysisResult && String(analysisResult.id) === String(id) && Array.isArray(analysisResult.ai_suggestions)
      ? analysisResult.ai_suggestions.slice(0, 3)
      : []
  )
  const [improvingIndex, setImprovingIndex] = useState(-1)
  const [coverLetter, setCoverLetter] = useState("")
  const [coverLoading, setCoverLoading] = useState(false)
  const [coverTone, setCoverTone] = useState("formal")
  const [coverParagraphs, setCoverParagraphs] = useState(4)
  const [selectedRole, setSelectedRole] = useState(
    (analysisResult && String(analysisResult.id) === String(id) && analysisResult.job_role) ||
      "Software Engineer"
  )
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

    let cancelled = false
    const load = async () => {
      setLoadingReport(true)
      setLoadError("")
      try {
        const fetched = await fetchAnalysisById(analysisId)
        if (cancelled) return
        if (fetched) {
          setActiveResult(fetched)
          setSelectedRole(fetched.job_role || "Software Engineer")
          setSmartSuggestions(Array.isArray(fetched.ai_suggestions) ? fetched.ai_suggestions.slice(0, 3) : [])
          recordAnalysis(fetched)
        } else {
          setActiveResult(null)
        }
      } catch (err) {
        if (!cancelled) setLoadError(err.message || "Unable to load analysis report.")
      } finally {
        if (!cancelled) setLoadingReport(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [id, recordAnalysis])

  const data = useMemo(() => {
    const matchedSkills = normalizeList(activeResult?.matched_skills || activeResult?.skills)
    const missingSkills = normalizeList(activeResult?.missing_skills)
    const improvementList = normalizeList(activeResult?.suggestions || activeResult?.improvements)
    return {
      matchedSkills,
      missingSkills,
      improvementList:
        improvementList.length > 0
          ? improvementList
          : missingSkills.length > 0
          ? missingSkills.map((skill) => `Add factual evidence of ${skill} only if you have used it.`)
          : ["Highlight measurable achievements with verified metrics."],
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

  if (loadError && !activeResult) {
    return (
      <div className="mx-auto max-w-[820px] p-4 sm:p-6 lg:p-8">
        <div role="alert" className="card p-8 text-center text-[13px] text-[var(--error)]">
          {loadError}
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
            description="No analysis report was found for this account and link."
            action={
              <button type="button" onClick={() => navigate("/analyzer")} className="btn btn-primary">
                <Upload size={14} /> Analyze Resume
              </button>
            }
          />
        </div>
      </div>
    )
  }

  const atsScore = Number(activeResult?.ats_score ?? 0)
  const scoreMeta = getScoreMeta(atsScore)
  const scoreBreakdown = {
    skills: Math.round(Number(activeResult?.score_breakdown?.skills ?? atsScore)),
    experience: Math.round(Number(activeResult?.score_breakdown?.experience ?? Math.max(0, atsScore - 4))),
    projects: Math.round(Number(activeResult?.score_breakdown?.projects ?? Math.max(0, atsScore - 2))),
    formatting: Math.round(Number(activeResult?.score_breakdown?.formatting ?? Math.max(0, atsScore - 3))),
  }
  const analysisId = activeResult?.id
  const totalSkills = data.matchedSkills.length + data.missingSkills.length
  const skillCoverage = totalSkills > 0 ? Math.round((data.matchedSkills.length / totalSkills) * 100) : 0

  const handleDownload = async () => {
    try {
      await downloadProtectedFile(`/download/${analysisId}`, activeResult?.resume_name || "resume.pdf")
    } catch (err) {
      toast.error(extractApiError(err, "Unable to download file."))
    }
  }

  const handleImproveBullet = async (index) => {
    const target = smartSuggestions[index]
    if (!target) return
    setImprovingIndex(index)
    try {
      const improved = await improveBullet({ bullet: target.original, context: selectedRole })
      setSmartSuggestions((prev) => prev.map((item, idx) => (idx === index ? { ...item, ...improved } : item)))
      toast.success("Bullet template updated.")
    } catch (err) {
      toast.error(err.message || "Unable to update bullet template.")
    } finally {
      setImprovingIndex(-1)
    }
  }

  const handleGenerateCoverLetter = async () => {
    setCoverLoading(true)
    try {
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
      toast.success("Cover letter draft generated.")
    } catch (err) {
      toast.error(err.message || "Unable to generate cover letter.")
    } finally {
      setCoverLoading(false)
    }
  }

  const handleRoleRecalculate = async () => {
    if (!analysisId || !selectedRole) return
    setRecalcLoading(true)
    try {
      const result = await recalculateScore({
        analysisId,
        role: selectedRole,
        jobDescription: analysisInput.jobDescription,
      })
      const merged = { ...activeResult, ...result, id: analysisId }
      setActiveResult(merged)
      setSmartSuggestions(Array.isArray(result.ai_suggestions) ? result.ai_suggestions.slice(0, 3) : [])
      recordAnalysis(merged)
      toast.success(`Recalculated for ${selectedRole}.`)
    } catch (err) {
      toast.error(err.message || "Unable to recalculate score.")
    } finally {
      setRecalcLoading(false)
    }
  }

  const handleGenerateInterviewQuestions = async () => {
    if (!analysisId) return
    setInterviewLoading(true)
    try {
      const result = await generateInterviewQuestions({ analysisId, role: selectedRole })
      setInterviewQuestions(result)
    } catch (err) {
      toast.error(err.message || "Unable to generate questions.")
    } finally {
      setInterviewLoading(false)
    }
  }

  const handleAtsFormatCheck = async () => {
    if (!analysisId) return
    setFormatLoading(true)
    try {
      const result = await runAtsFormatCheck({ analysisId, role: selectedRole })
      setAtsFormatResult(result)
    } catch (err) {
      toast.error(err.message || "Unable to run ATS format check.")
    } finally {
      setFormatLoading(false)
    }
  }

  const handleImproveResumeOneClick = async () => {
    if (!analysisId) return
    setImproveResumeLoading(true)
    try {
      const result = await improveResumeOneClick({ analysisId, role: selectedRole })
      setImprovedResumePack(result)
    } catch (err) {
      toast.error(err.message || "Unable to generate bullet rewrites.")
    } finally {
      setImproveResumeLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Link
            to="/history"
            className="mb-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-theme-textSecondary hover:text-theme-text transition-colors"
          >
            <ArrowLeft size={14} /> Back to history
          </Link>
          <h2 className="page-title">ATS Compatibility Report</h2>
          <p className="page-subtitle mt-1">
            {activeResult?.resume_name || uploadedResume?.name || "Resume"} · Target role:{" "}
            <span className="font-medium text-theme-text">{activeResult?.job_role || "General"}</span>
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
              <option key={role} value={role}>{role}</option>
            ))}
          </select>
          <button type="button" onClick={handleRoleRecalculate} disabled={recalcLoading} className="btn btn-secondary">
            <RefreshCw size={14} className={recalcLoading ? "animate-spin" : ""} />
            {recalcLoading ? "Recalculating..." : "Recalculate"}
          </button>
          {analysisId && (
            <button type="button" onClick={handleDownload} className="btn btn-secondary">
              <Download size={14} /> Download
            </button>
          )}
          <button type="button" onClick={() => navigate("/analyzer")} className="btn btn-primary">
            <Upload size={14} /> Analyze New
          </button>
        </div>
      </div>

      {/* Explicit disclaimer */}
      <div className="flex items-start gap-2.5 rounded-lg border border-[var(--accent-border)] bg-theme-accentSoft px-4 py-3 text-[12px] text-theme-accentText">
        <Info size={15} className="mt-0.5 shrink-0" />
        <span>
          {activeResult?.score_disclaimer ||
            "This ATS score is an estimated compatibility score based on keyword, skill, experience, project, and formatting signals — not a guarantee of shortlisting or selection."}
        </span>
      </div>

      {activeResult?.warning && (
        <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-[var(--warning-border)] bg-[var(--warning-soft)] px-4 py-3 text-[13px] text-[var(--warning)]">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>{activeResult.warning}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="card p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-theme-textSecondary">Estimated ATS Score</span>
            <span className={`badge ${scoreMeta.badge}`}>{scoreMeta.label}</span>
          </div>
          <div className="my-5 flex items-baseline gap-1.5">
            <span className="text-[52px] font-semibold tracking-tight leading-none tabular-nums" style={{ color: scoreMeta.color }}>
              {atsScore}
            </span>
            <span className="text-[20px] font-medium text-theme-textSecondary">/ 100</span>
          </div>
          <div className="h-2 w-full rounded-full bg-theme-surfaceMuted overflow-hidden">
            <div className="h-full rounded-full transition-all duration-300" style={{ width: `${Math.max(2, Math.min(100, atsScore))}%`, backgroundColor: scoreMeta.color }} />
          </div>
          <p className="mt-3 text-[12px] text-theme-textSecondary">
            Estimated JD Keyword Match:{" "}
            <span className="font-medium text-theme-text tabular-nums">{activeResult?.jd_match?.match_percent ?? atsScore}%</span>
          </p>
        </div>

        <div className="card p-6 lg:col-span-2">
          <h3 className="text-[14px] font-semibold text-theme-text">Score Breakdown</h3>
          <p className="text-[12px] text-theme-textSecondary mb-5">Component signals contributing to the estimated compatibility score</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {Object.entries(scoreBreakdown).map(([key, value]) => (
              <div key={key} className="rounded-lg border border-theme-border bg-theme-bg p-3.5">
                <div className="flex items-center justify-between text-[13px] mb-2">
                  <span className="capitalize font-medium text-theme-text">{key}</span>
                  <span className="font-semibold text-theme-text tabular-nums">{value}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-theme-surfaceMuted overflow-hidden">
                  <div className="h-full rounded-full bg-theme-accent transition-all duration-300" style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-5">
          <div>
            <h3 className="text-[15px] font-semibold text-theme-text">Skill Gap Analysis</h3>
            <p className="text-[12px] text-theme-textSecondary">Comparison of detected resume skills against target role benchmarks</p>
          </div>
          <span className="badge badge-accent w-fit tabular-nums">
            {skillCoverage}% skill coverage ({data.matchedSkills.length}/{totalSkills || 0})
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-lg border border-theme-border bg-theme-bg p-4">
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle2 size={16} className="text-[var(--success)]" />
              <h4 className="text-[13px] font-semibold text-theme-text">Matched Skills ({data.matchedSkills.length})</h4>
            </div>
            {data.matchedSkills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {data.matchedSkills.map((skill) => <span key={skill} className="badge badge-success capitalize">{skill}</span>)}
              </div>
            ) : (
              <p className="text-[13px] text-theme-textSecondary">No matched skills detected.</p>
            )}
          </div>

          <div className="rounded-lg border border-theme-border bg-theme-bg p-4">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle size={16} className="text-[var(--warning)]" />
              <h4 className="text-[13px] font-semibold text-theme-text">Missing Skills ({data.missingSkills.length})</h4>
            </div>
            {data.missingSkills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {data.missingSkills.map((skill) => <span key={skill} className="badge badge-error capitalize">{skill}</span>)}
              </div>
            ) : (
              <p className="text-[13px] text-theme-textSecondary">No critical skill gaps detected.</p>
            )}
          </div>
        </div>
      </div>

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
              <Clipboard size={13} /> Copy
            </button>
          </div>
          <ul className="space-y-2.5">
            {data.improvementList.map((tip, i) => (
              <li key={`${tip}-${i}`} className="flex items-start gap-2.5 rounded-lg border border-theme-border bg-theme-bg px-3.5 py-2.5 text-[13px] text-theme-text">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-theme-accent" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card p-6">
          <h3 className="text-[14px] font-semibold text-theme-text mb-4">Bullet Rewrite Templates</h3>
          {smartSuggestions.length === 0 ? (
            <p className="text-[13px] text-theme-textSecondary">No selectable bullet lines found to rewrite.</p>
          ) : (
            <div className="space-y-3">
              {smartSuggestions.map((item, idx) => (
                <div key={`${item.original}-${idx}`} className="rounded-lg border border-theme-border bg-theme-bg p-4 space-y-2.5">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-theme-textSecondary">Original</p>
                    <p className="mt-0.5 text-[13px] text-theme-textSecondary">{item.original}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--success)]">Suggested Template</p>
                    <p className="mt-0.5 text-[13px] font-medium text-theme-text">{item.improved}</p>
                  </div>
                  <button type="button" onClick={() => handleImproveBullet(idx)} disabled={improvingIndex === idx} className="btn btn-secondary w-full py-2 text-[12px]">
                    {improvingIndex === idx ? "Updating..." : "Refresh template"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card p-6 space-y-3">
          <div className="flex items-center gap-2">
            <FileSearch size={16} className="text-theme-accent" />
            <h3 className="text-[14px] font-semibold text-theme-text">Parsed Resume Summary</h3>
          </div>
          <div className="space-y-2 text-[13px]">
            <p className="text-theme-textSecondary">Candidate: <span className="font-medium text-theme-text">{activeResult?.parsed_sections?.name || "Not detected"}</span></p>
            <p className="text-theme-textSecondary">Experience: <span className="text-theme-text">{activeResult?.parsed_sections?.experience_extracted || "Not extracted"}</span></p>
            <div>
              <p className="text-theme-textSecondary mb-1">Extracted skills:</p>
              <p className="text-theme-text">{(activeResult?.parsed_sections?.skills_extracted || data.matchedSkills).slice(0, 12).join(", ") || "None extracted"}</p>
            </div>
          </div>
        </div>

        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquareQuote size={16} className="text-theme-accent" />
              <h3 className="text-[14px] font-semibold text-theme-text">Interview Preparation</h3>
            </div>
            <button type="button" onClick={handleGenerateInterviewQuestions} disabled={interviewLoading} className="btn btn-secondary px-3 py-1.5 text-[12px]">
              {interviewLoading ? "Generating..." : "Generate Questions"}
            </button>
          </div>
          {interviewQuestions ? (
            <div className="space-y-3">
              {["hr", "technical", "project_based"].map((group) => (
                <div key={group}>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-theme-textSecondary mb-1">{group.replace("_", " ")}</p>
                  <ul className="list-disc pl-5 space-y-1 text-[13px] text-theme-text">
                    {(interviewQuestions[group] || []).map((q) => <li key={q}>{q}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-theme-textSecondary">Generate HR, technical, and project questions based on this resume.</p>
          )}
        </div>

        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-semibold text-theme-text">ATS Format Check</h3>
            <button type="button" onClick={handleAtsFormatCheck} disabled={formatLoading} className="btn btn-secondary px-3 py-1.5 text-[12px]">
              {formatLoading ? "Checking..." : "Run Check"}
            </button>
          </div>
          {atsFormatResult ? (
            <div className="space-y-3">
              {atsFormatResult.checks && Object.keys(atsFormatResult.checks).length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(atsFormatResult.checks).map(([key, passed]) => (
                    <div key={key} className="flex items-center gap-2 rounded-lg border border-theme-border bg-theme-bg px-3 py-2 text-[12px]">
                      {passed ? <Check size={14} className="text-[var(--success)]" /> : <X size={14} className="text-[var(--error)]" />}
                      <span className="capitalize text-theme-text">{key.replace(/^has_/, "").replace(/_/g, " ")}</span>
                    </div>
                  ))}
                </div>
              )}
              {(atsFormatResult.issues || []).length === 0 ? (
                <p className="text-[13px] text-[var(--success)]">No major formatting issues found.</p>
              ) : (
                <ul className="list-disc pl-5 space-y-1 text-[13px] text-theme-textSecondary">
                  {atsFormatResult.issues.map((issue) => <li key={issue}>{issue}</li>)}
                </ul>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-theme-textSecondary">Verify essential sections (Summary, Experience, Projects, Skills, Education).</p>
          )}
        </div>

        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-semibold text-theme-text">Bullet Rewrite Pack</h3>
            <button type="button" onClick={handleImproveResumeOneClick} disabled={improveResumeLoading} className="btn btn-secondary px-3 py-1.5 text-[12px]">
              {improveResumeLoading ? "Generating..." : "Improve Bullets"}
            </button>
          </div>
          {improvedResumePack?.improved_bullets?.length ? (
            <div className="space-y-3">
              <ul className="space-y-2">
                {improvedResumePack.improved_bullets.slice(0, 4).map((b, idx) => (
                  <li key={`${b}-${idx}`} className="rounded-lg border border-theme-border bg-theme-bg p-2.5 text-[12px] text-theme-text">{b}</li>
                ))}
              </ul>
              <a
                className="btn btn-secondary w-fit text-[12px]"
                href={`data:text/plain;charset=utf-8,${encodeURIComponent(improvedResumePack.improved_bullets.join("\n"))}`}
                download={`improved-bullets-${analysisId || "draft"}.txt`}
              >
                <Download size={13} /> Download templates
              </a>
            </div>
          ) : (
            <p className="text-[13px] text-theme-textSecondary">Generate factual bullet rewrite templates with placeholders for verified metrics.</p>
          )}
        </div>
      </div>

      <div className="card p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <FilePenLine size={16} className="text-theme-accent" />
            <div>
              <h3 className="text-[14px] font-semibold text-theme-text">Cover Letter Draft</h3>
              <p className="text-[12px] text-theme-textSecondary">Grounded in your resume&apos;s verified skills — replace placeholders before sending</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select className="input w-auto" value={coverTone} onChange={(e) => setCoverTone(e.target.value)}>
              <option value="formal">Formal</option>
              <option value="confident">Confident</option>
            </select>
            <select className="input w-auto" value={coverParagraphs} onChange={(e) => setCoverParagraphs(Number(e.target.value))}>
              <option value={3}>3 paragraphs</option>
              <option value={4}>4 paragraphs</option>
              <option value={5}>5 paragraphs</option>
            </select>
            <button type="button" onClick={handleGenerateCoverLetter} disabled={coverLoading} className="btn btn-primary">
              {coverLoading ? "Generating..." : "Generate Draft"}
            </button>
          </div>
        </div>

        {coverLetter && (
          <div className="space-y-3 border-t border-theme-border pt-4">
            <textarea
              className="input min-h-[220px] font-sans text-[13px] leading-relaxed"
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
            />
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-secondary text-[12px]" onClick={async () => { await navigator.clipboard.writeText(coverLetter); toast.success("Cover letter copied.") }}>
                <Clipboard size={13} /> Copy text
              </button>
              <a className="btn btn-secondary text-[12px]" href={`data:text/plain;charset=utf-8,${encodeURIComponent(coverLetter)}`} download={`cover-letter-${analysisId || "draft"}.txt`}>
                <Download size={13} /> Download .txt
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
