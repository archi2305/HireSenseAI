import { Target } from "lucide-react"

function ATSScoreCard({ score = 0, breakdown = null }) {
  const safeScore = Math.max(0, Math.min(100, Number(score || 0)))
  const circumference = 2 * Math.PI * 45
  const strokeDashoffset = circumference - (safeScore / 100) * circumference

  const statusColor =
    safeScore >= 80 ? "var(--success)" : safeScore >= 60 ? "var(--warning)" : "var(--error)"

  const label =
    safeScore >= 80 ? "Strong" : safeScore >= 60 ? "Good" : safeScore >= 40 ? "Fair" : "Needs Work"

  const metrics = breakdown
    ? Object.entries(breakdown).map(([k, v]) => ({ label: k, value: Math.round(Number(v || 0)) }))
    : []

  return (
    <div className="card p-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-theme-accentSoft text-theme-accentText">
          <Target size={18} />
        </div>
        <div>
          <h2 className="text-[15px] font-semibold text-theme-text">ATS Compatibility Score</h2>
          <p className="text-[12px] text-theme-textSecondary">Resume alignment and readiness</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-8">
        <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
            <circle
              stroke="var(--border)"
              strokeWidth="8"
              fill="transparent"
              r="45"
              cx="50"
              cy="50"
            />
            <circle
              stroke={statusColor}
              strokeWidth="8"
              strokeLinecap="round"
              fill="transparent"
              r="45"
              cx="50"
              cy="50"
              style={{
                strokeDasharray: circumference,
                strokeDashoffset,
                transition: "stroke-dashoffset 250ms ease",
              }}
            />
          </svg>
          <div className="absolute text-center">
            <p className="text-[32px] font-semibold tabular-nums leading-none" style={{ color: statusColor }}>
              {safeScore}
            </p>
            <p className="mt-1 text-[11px] text-theme-textSecondary">out of 100</p>
          </div>
        </div>

        <div className="flex-1 w-full space-y-3">
          <div className="flex items-center justify-between rounded-lg border border-theme-border bg-theme-bg px-3.5 py-2.5">
            <span className="text-[13px] font-medium text-theme-textSecondary">Status</span>
            <span className="text-[13px] font-semibold" style={{ color: statusColor }}>{label}</span>
          </div>

          {metrics.map((metric) => (
            <div key={metric.label}>
              <div className="mb-1 flex justify-between text-[12px]">
                <span className="capitalize text-theme-textSecondary">{metric.label}</span>
                <span className="font-medium text-theme-text tabular-nums">{metric.value}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-theme-surfaceMuted overflow-hidden">
                <div
                  className="h-full rounded-full bg-theme-accent transition-all duration-300"
                  style={{ width: `${Math.max(0, Math.min(100, metric.value))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default ATSScoreCard
