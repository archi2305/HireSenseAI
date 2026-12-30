import { CheckCircle2, Circle, Loader2 } from "lucide-react"

const steps = [
  "Uploading resume file",
  "Extracting document text",
  "Detecting skills and sections",
  "Calculating ATS score and suggestions",
]

export default function AnalyzerLoadingSteps({ currentStep = 0 }) {
  return (
    <div className="card p-6">
      <p className="page-eyebrow">Analysis in progress</p>
      <h3 className="mt-1 text-[16px] font-semibold text-theme-text">
        {steps[Math.min(currentStep, steps.length - 1)]}...
      </h3>
      <div className="mt-4 space-y-2.5">
        {steps.map((step, idx) => {
          const done = idx < currentStep
          const active = idx === currentStep
          return (
            <div
              key={step}
              className={`flex items-center gap-2.5 text-[13px] ${
                done || active ? "text-theme-text" : "text-theme-textMuted"
              }`}
            >
              {done ? (
                <CheckCircle2 size={16} className="text-[var(--success)] shrink-0" />
              ) : active ? (
                <Loader2 size={16} className="animate-spin text-theme-accent shrink-0" />
              ) : (
                <Circle size={16} className="shrink-0" />
              )}
              <span className={active ? "font-medium" : ""}>{step}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
