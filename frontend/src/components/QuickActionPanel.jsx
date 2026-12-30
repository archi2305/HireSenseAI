import React from "react"
import { Upload, BarChart3, Search } from "lucide-react"
import { useNavigate } from "react-router-dom"

export default function QuickActionPanel() {
  const navigate = useNavigate()

  const actions = [
    { label: "Analyze Resume", icon: Upload, path: "/analyzer" },
    { label: "ATS Analytics", icon: BarChart3, path: "/analytics" },
    { label: "Search", icon: Search, path: "/search" },
  ]

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {actions.map((action) => {
        const Icon = action.icon
        return (
          <button
            key={action.path}
            type="button"
            onClick={() => navigate(action.path)}
            className="btn btn-secondary"
          >
            <Icon size={14} className="text-theme-accent" />
            {action.label}
          </button>
        )
      })}
    </div>
  )
}
