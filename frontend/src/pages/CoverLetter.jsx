import { useEffect, useState } from "react"
import { Clipboard, Download, FilePenLine, Loader2 } from "lucide-react"
import toast from "react-hot-toast"
import { fetchAnalysesHistory, generateCoverLetter } from "../services/analysisService"

const ROLES = [
  "Software Engineer",
  "Backend Developer",
  "Frontend Developer",
  "Full Stack Developer",
  "Data Analyst",
  "Machine Learning Engineer",
  "DevOps Engineer",
  "Cloud Engineer",
  "Mobile App Developer",
  "UI/UX Designer",
]

export default function CoverLetter() {
  const [resumes, setResumes] = useState([])
  const [resumeId, setResumeId] = useState("")
  const [role, setRole] = useState("Software Engineer")
  const [jobDescription, setJobDescription] = useState("")
  const [tone, setTone] = useState("formal")
  const [paragraphs, setParagraphs] = useState(4)
  const [generating, setGenerating] = useState(false)
  const [coverLetter, setCoverLetter] = useState("")

  useEffect(() => {
    fetchAnalysesHistory().then((records) => {
      if (Array.isArray(records)) setResumes(records)
    })
  }, [])

  const handleGenerate = async (e) => {
    e.preventDefault()
    setGenerating(true)
    try {
      const result = await generateCoverLetter({
        resumeId: resumeId ? Number(resumeId) : undefined,
        role,
        jobDescription,
        tone,
        paragraphs,
      })
      setCoverLetter(result?.cover_letter || "")
      toast.success("Cover letter generated.")
    } catch {
      toast.error("Failed to generate cover letter.")
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <p className="page-eyebrow">Intelligence</p>
        <h2 className="page-title mt-1">Cover Letter Generator</h2>
        <p className="page-subtitle mt-1">
          Create a concise, role-aligned cover letter informed by your saved resume analysis and job description.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <form onSubmit={handleGenerate} className="card p-6 space-y-4 lg:col-span-2">
          <div>
            <label htmlFor="cl-resume" className="label">Base Resume (Optional)</label>
            <select
              id="cl-resume"
              className="input"
              value={resumeId}
              onChange={(e) => {
                const nextId = e.target.value
                setResumeId(nextId)
                const match = resumes.find((r) => String(r.id) === String(nextId))
                if (match?.job_role) setRole(match.job_role)
              }}
            >
              <option value="">Use role defaults only</option>
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.resume_name} ({r.job_role || "General"})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cl-role" className="label">Target Role</label>
            <select
              id="cl-role"
              className="input"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              {ROLES.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cl-tone" className="label">Tone</label>
              <select
                id="cl-tone"
                className="input"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
              >
                <option value="formal">Formal</option>
                <option value="confident">Confident</option>
              </select>
            </div>
            <div>
              <label htmlFor="cl-len" className="label">Length</label>
              <select
                id="cl-len"
                className="input"
                value={paragraphs}
                onChange={(e) => setParagraphs(Number(e.target.value))}
              >
                <option value={3}>3 paragraphs</option>
                <option value={4}>4 paragraphs</option>
                <option value={5}>5 paragraphs</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="cl-jd" className="label">Job Description (Optional)</label>
            <textarea
              id="cl-jd"
              className="input min-h-[160px] resize-y"
              placeholder="Paste the job posting highlights to tailor your letter..."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
            />
          </div>

          <button type="submit" disabled={generating} className="btn btn-primary w-full py-2.5">
            {generating ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <FilePenLine size={15} />
                Generate Cover Letter
              </>
            )}
          </button>
        </form>

        <div className="card flex flex-col p-6 lg:col-span-3">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-semibold text-theme-text">Generated Draft</h3>
              <p className="text-[12px] text-theme-textSecondary">
                Edit inline before copying or downloading
              </p>
            </div>
            {coverLetter && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(coverLetter)
                    toast.success("Copied to clipboard.")
                  }}
                  className="btn btn-secondary px-3 py-1.5 text-[12px]"
                >
                  <Clipboard size={13} />
                  Copy
                </button>
                <a
                  className="btn btn-secondary px-3 py-1.5 text-[12px]"
                  href={`data:text/plain;charset=utf-8,${encodeURIComponent(coverLetter)}`}
                  download={`cover-letter-${role.toLowerCase().replace(/\s+/g, "-")}.txt`}
                >
                  <Download size={13} />
                  Download
                </a>
              </div>
            )}
          </div>

          {coverLetter ? (
            <textarea
              className="input flex-1 min-h-[380px] resize-y font-sans text-[13px] leading-relaxed"
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
            />
          ) : (
            <div className="flex flex-1 min-h-[380px] flex-col items-center justify-center rounded-xl border border-dashed border-theme-border bg-theme-bg p-8 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-theme-accentSoft text-theme-accentText">
                <FilePenLine size={20} />
              </div>
              <p className="text-[14px] font-medium text-theme-text">No draft generated yet</p>
              <p className="mt-1 max-w-xs text-[12px] text-theme-textSecondary">
                Choose a target role and click Generate Cover Letter to draft a tailored version.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
