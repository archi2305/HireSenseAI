import React from "react"
import { Bell, CheckCircle2, Info } from "lucide-react"

const NotificationDropdown = ({ items = [], onDismissAll }) => {
  if (!items || items.length === 0) {
    return (
      <div className="p-8 text-center">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-theme-surfaceMuted text-theme-textSecondary">
          <Bell size={18} />
        </div>
        <p className="text-[13px] font-medium text-theme-text">You are all caught up</p>
        <p className="mt-1 text-[12px] text-theme-textSecondary">
          No unread notifications right now.
        </p>
      </div>
    )
  }

  return (
    <div className="flex max-h-[380px] flex-col">
      <div className="flex items-center justify-between border-b border-theme-border px-4 py-3">
        <h3 className="text-[13px] font-semibold text-theme-text">Notifications</h3>
        <span className="badge badge-accent">{items.length} new</span>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-theme-border">
        {items.map((item) => {
          const Icon = item.type === "success" ? CheckCircle2 : Info
          return (
            <div
              key={item.id}
              className="flex items-start gap-3 px-4 py-3 hover:bg-theme-hover transition-colors"
            >
              <div
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  item.type === "success"
                    ? "bg-[var(--success-soft)] text-[var(--success)]"
                    : "bg-theme-accentSoft text-theme-accentText"
                }`}
              >
                <Icon size={15} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-theme-text leading-snug">
                  {item.title || "Update"}
                </p>
                <p className="mt-0.5 text-[12px] text-theme-textSecondary leading-relaxed">
                  {item.message}
                </p>
                {item.time && (
                  <p className="mt-1 text-[11px] text-theme-textMuted">{item.time}</p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="border-t border-theme-border p-2">
        <button
          type="button"
          onClick={onDismissAll}
          className="w-full rounded-lg py-2 text-[12px] font-medium text-theme-textSecondary hover:bg-theme-hover hover:text-theme-text transition-colors"
        >
          Mark all as read
        </button>
      </div>
    </div>
  )
}

export default NotificationDropdown
