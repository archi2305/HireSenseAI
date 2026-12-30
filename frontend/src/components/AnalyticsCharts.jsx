import React, { useMemo } from "react"
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts"
import { useTheme } from "../context/ThemeContext"
import EmptyState from "./EmptyState"
import { BarChart3 } from "lucide-react"

function ChartTooltip({ active, payload, label, suffix = "" }) {
  if (!active || !payload || !payload.length) return null
  return (
    <div className="rounded-lg border border-theme-border bg-theme-surface px-3 py-2 shadow-elevated">
      {label && <p className="text-[11px] font-medium text-theme-textSecondary mb-0.5">{label}</p>}
      {payload.map((entry, idx) => (
        <p key={idx} className="text-[13px] font-semibold text-theme-text tabular-nums">
          {entry.name ? `${entry.name}: ` : ""}
          {entry.value}
          {suffix}
        </p>
      ))}
    </div>
  )
}

export default function AnalyticsCharts({
  trend = [],
  scores = [],
  skills = [],
  showSkills = true,
  compact = false,
}) {
  const { theme } = useTheme()
  const isDark = theme === "dark"

  const colors = useMemo(
    () => ({
      text: isDark ? "#A1A1AA" : "#71717A",
      grid: isDark ? "#2E2E38" : "#E4E4E7",
      accent: "#9575CD",
      muted: isDark ? "#52525B" : "#D4D4D8",
      success: isDark ? "#4ADE80" : "#15803D",
      warning: isDark ? "#FBBF24" : "#B45309",
      error: isDark ? "#F87171" : "#DC2626",
    }),
    [isDark]
  )

  const bucketColors = {
    "0-50": colors.error,
    "50-80": colors.warning,
    "80+": colors.success,
  }

  const chartHeight = compact ? 220 : 260

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Resume analysis trend */}
      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-[14px] font-semibold text-theme-text">Resume Analysis Trend</h3>
            <p className="text-[12px] text-theme-textSecondary">Daily analyses recorded</p>
          </div>
          <span className="badge badge-accent">Live data</span>
        </div>

        {trend.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No trend data yet"
            description="Analyze resumes across dates to see volume trends."
          />
        ) : (
          <div style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="mlTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={colors.accent} stopOpacity={isDark ? 0.28 : 0.2} />
                    <stop offset="100%" stopColor={colors.accent} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={colors.grid} strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: colors.text, fontSize: 11 }}
                  tickFormatter={(value) => {
                    if (!value) return ""
                    const parts = String(value).split("-")
                    return parts.length === 3 ? `${parts[1]}/${parts[2]}` : value
                  }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: colors.text, fontSize: 11 }}
                />
                <Tooltip content={<ChartTooltip suffix=" analyses" />} />
                <Area
                  type="monotone"
                  dataKey="count"
                  name="Analyses"
                  stroke={colors.accent}
                  strokeWidth={2}
                  fill="url(#mlTrendFill)"
                  isAnimationActive={false}
                  activeDot={{ r: 4, fill: colors.accent, strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* ATS score distribution */}
      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-[14px] font-semibold text-theme-text">ATS Score Distribution</h3>
            <p className="text-[12px] text-theme-textSecondary">Resumes grouped by score range</p>
          </div>
        </div>

        {scores.length === 0 || scores.every((s) => Number(s.value || 0) === 0) ? (
          <EmptyState
            icon={BarChart3}
            title="No score distribution yet"
            description="Upload a resume to populate ATS score brackets."
          />
        ) : (
          <div style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scores} margin={{ top: 8, right: 8, left: -20, bottom: 0 }} barSize={44}>
                <CartesianGrid vertical={false} stroke={colors.grid} strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: colors.text, fontSize: 12 }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: colors.text, fontSize: 11 }}
                />
                <Tooltip content={<ChartTooltip suffix=" resumes" />} cursor={{ fill: isDark ? "rgba(255,255,255,0.03)" : "rgba(24,24,27,0.03)" }} />
                <Bar dataKey="value" name="Resumes" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                  {scores.map((entry, idx) => (
                    <Cell
                      key={`score-cell-${idx}`}
                      fill={bucketColors[entry.name] || colors.accent}
                      fillOpacity={0.85}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Optional top matched skills */}
      {showSkills && (
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4">
            <h3 className="text-[14px] font-semibold text-theme-text">Top Matched Skills</h3>
            <p className="text-[12px] text-theme-textSecondary">
              Most frequently detected skills across analyzed resumes
            </p>
          </div>

          {skills.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No skill metrics yet"
              description="Skills extracted from analyzed resumes will appear here."
            />
          ) : (
            <div style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={skills} layout="vertical" margin={{ top: 0, right: 20, left: 10, bottom: 0 }} barSize={16}>
                  <CartesianGrid horizontal={false} stroke={colors.grid} strokeDasharray="3 3" />
                  <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: colors.text, fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    width={110}
                    tick={{ fill: colors.text, fontSize: 12 }}
                  />
                  <Tooltip content={<ChartTooltip suffix=" resumes" />} cursor={{ fill: isDark ? "rgba(255,255,255,0.03)" : "rgba(24,24,27,0.03)" }} />
                  <Bar dataKey="count" name="Matches" fill={colors.accent} radius={[0, 6, 6, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
