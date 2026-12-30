import React from "react"
import { Inbox } from "lucide-react"

export default function EmptyState({
  title = "No records yet",
  description = "Upload a resume to start generating insights.",
  icon: Icon = Inbox,
  action,
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-theme-border bg-theme-surfaceMuted text-theme-textSecondary">
        <Icon size={20} strokeWidth={1.75} />
      </div>
      <h3 className="text-[14px] font-semibold text-theme-text">{title}</h3>
      <p className="mt-1 max-w-sm text-[13px] text-theme-textSecondary leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
