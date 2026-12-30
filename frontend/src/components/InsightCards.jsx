import React from "react"
import { TrendingUp, AlertCircle, Lightbulb } from "lucide-react"

export default function InsightCards({ items = [] }) {
  if (!items || items.length === 0) return null

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {items.map((insight, i) => {
        const Icon =
          insight.type === "warning"
            ? AlertCircle
            : insight.type === "trend"
            ? TrendingUp
            : Lightbulb
        return (
          <div key={i} className="card p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-theme-accentSoft text-theme-accentText">
                <Icon size={17} />
              </div>
              <div className="min-w-0">
                <h4 className="text-[13px] font-semibold text-theme-text">{insight.title}</h4>
                <p className="mt-1 text-[12px] leading-relaxed text-theme-textSecondary">
                  {insight.desc}
                </p>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
