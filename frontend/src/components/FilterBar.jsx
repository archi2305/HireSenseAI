import React from "react"
import { Search, Filter, Calendar, ChevronDown, Briefcase } from "lucide-react"
import { useDashboard } from "../context/DashboardContext"

export default function FilterBar() {
  const { searchTerm, setSearchTerm } = useDashboard()

  const filterOptions = [
    { label: "Date Range", icon: Calendar, value: "All Time" },
    { label: "Job Role", icon: Briefcase, value: "All Roles" },
    { label: "Source", icon: Filter, value: "All Sources" },
  ]

  return (
    <div className="card flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
      <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-[280px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-theme-textSecondary" />
          <input
            type="text"
            placeholder="Filter candidates..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input pl-9"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto">
          {filterOptions.map((opt) => {
            const Icon = opt.icon
            return (
              <button
                key={opt.label}
                type="button"
                className="btn btn-secondary shrink-0 px-3 py-2 text-[12px]"
              >
                <Icon size={13} className="text-theme-textSecondary" />
                <span>{opt.value}</span>
                <ChevronDown size={13} className="text-theme-textMuted" />
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
