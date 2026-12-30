import { CheckCircle2, XCircle, Lightbulb, BarChart3 } from "lucide-react"

function SkillsAnalysis({ matchedSkills = [], missingSkills = [], suggestions = "" }) {
  return (
    <div className="card p-6 space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-theme-accentSoft text-theme-accentText">
          <BarChart3 size={18} />
        </div>
        <h2 className="text-[15px] font-semibold text-theme-text">Skills Analysis</h2>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-theme-border bg-theme-bg p-4">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 size={16} className="text-[var(--success)]" />
            <span className="text-[13px] font-semibold text-theme-text">Matched Skills</span>
            <span className="ml-auto badge badge-success">{matchedSkills.length} found</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {matchedSkills.length > 0 ? (
              matchedSkills.map((skill, index) => (
                <span key={index} className="badge badge-success capitalize">
                  {skill}
                </span>
              ))
            ) : (
              <p className="text-[13px] text-theme-textSecondary">No matched skills yet.</p>
            )}
          </div>
        </div>

        <div className="rounded-lg border border-theme-border bg-theme-bg p-4">
          <div className="flex items-center gap-2 mb-3">
            <XCircle size={16} className="text-[var(--error)]" />
            <span className="text-[13px] font-semibold text-theme-text">Missing Skills</span>
            <span className="ml-auto badge badge-error">{missingSkills.length} missing</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {missingSkills.length > 0 ? (
              missingSkills.map((skill, index) => (
                <span key={index} className="badge badge-error capitalize">
                  {skill}
                </span>
              ))
            ) : (
              <p className="text-[13px] text-theme-textSecondary">No skill gaps identified.</p>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-theme-border bg-theme-bg p-4">
        <div className="flex items-center gap-2 mb-2">
          <Lightbulb size={16} className="text-[var(--warning)]" />
          <span className="text-[13px] font-semibold text-theme-text">Suggestions</span>
        </div>
        <p className="text-[13px] leading-relaxed text-theme-textSecondary">
          {suggestions || "Suggestions will appear after analysis."}
        </p>
      </div>
    </div>
  )
}

export default SkillsAnalysis
