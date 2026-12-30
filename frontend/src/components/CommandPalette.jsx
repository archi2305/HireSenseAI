import React, { useState, useEffect, useRef, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { useNavigate } from "react-router-dom"
import {
  Search,
  LayoutDashboard,
  FileSearch,
  FolderOpen,
  History,
  BarChart3,
  MessageSquare,
  FilePenLine,
  Settings,
  User,
  ArrowRight,
  X,
  Upload,
} from "lucide-react"
import { useDashboard } from "../context/DashboardContext"

const PAGES = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, path: "/dashboard", group: "Pages" },
  { id: "analyzer", label: "Resume Analyzer", icon: FileSearch, path: "/analyzer", group: "Pages" },
  { id: "resumes", label: "My Resumes", icon: FolderOpen, path: "/resumes", group: "Pages" },
  { id: "history", label: "Analysis History", icon: History, path: "/history", group: "Pages" },
  { id: "analytics", label: "ATS Analytics", icon: BarChart3, path: "/analytics", group: "Pages" },
  { id: "assistant", label: "AI Career Assistant", icon: MessageSquare, path: "/assistant", group: "Pages" },
  { id: "cover-letter", label: "Cover Letter Generator", icon: FilePenLine, path: "/cover-letter", group: "Pages" },
  { id: "profile", label: "Profile", icon: User, path: "/profile", group: "Account" },
  { id: "settings", label: "Settings", icon: Settings, path: "/settings", group: "Account" },
]

const ACTIONS = [
  { id: "upload", label: "Analyze a new resume", icon: Upload, path: "/analyzer", group: "Quick actions" },
  { id: "draft-cover", label: "Generate a cover letter", icon: FilePenLine, path: "/cover-letter", group: "Quick actions" },
]

export default function CommandPalette({ open, onClose }) {
  const [query, setQuery] = useState("")
  const [cursor, setCursor] = useState(0)
  const { candidates } = useDashboard()
  const navigate = useNavigate()
  const inputRef = useRef(null)

  useEffect(() => {
    if (open) {
      setQuery("")
      setCursor(0)
      setTimeout(() => inputRef.current?.focus(), 40)
    }
  }, [open])

  const q = query.trim().toLowerCase()

  const candidateItems = (Array.isArray(candidates) ? candidates : [])
    .filter((c) => !q || `${c.name || ""} ${c.role || ""}`.toLowerCase().includes(q))
    .slice(0, q ? 5 : 3)
    .map((c) => ({
      id: `resume-${c.id}`,
      label: c.name || "Untitled Resume",
      sub: c.role || "General",
      icon: FolderOpen,
      group: "Recent analyses",
      path: `/results/${c.id}`,
      score: c.ats_score,
    }))

  const pageItems = PAGES.filter((p) => !q || p.label.toLowerCase().includes(q))
  const actionItems = ACTIONS.filter((a) => !q || a.label.toLowerCase().includes(q))

  const allItems = [...actionItems, ...pageItems, ...candidateItems]

  const handleSelect = useCallback(
    (item) => {
      if (item.path) navigate(item.path)
      onClose()
    },
    [navigate, onClose]
  )

  useEffect(() => {
    if (!open) return
    const handler = (e) => {
      if (e.key === "Escape") {
        onClose()
        return
      }
      if (e.key === "ArrowDown") {
        e.preventDefault()
        setCursor((c) => Math.min(c + 1, Math.max(0, allItems.length - 1)))
      }
      if (e.key === "ArrowUp") {
        e.preventDefault()
        setCursor((c) => Math.max(c - 1, 0))
      }
      if (e.key === "Enter" && allItems[cursor]) {
        e.preventDefault()
        handleSelect(allItems[cursor])
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [open, cursor, allItems, handleSelect, onClose])

  const groups = {}
  allItems.forEach((item, idx) => {
    if (!groups[item.group]) groups[item.group] = []
    groups[item.group].push({ ...item, _idx: idx })
  })

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[1100] flex items-start justify-center pt-[14vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="relative z-10 w-full max-w-lg rounded-xl border border-theme-border bg-theme-surface shadow-modal overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
          >
            <div className="flex items-center gap-3 border-b border-theme-border px-4 py-3">
              <Search size={16} className="text-theme-accent shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setCursor(0)
                }}
                placeholder="Jump to a page, resume, or action..."
                className="flex-1 bg-transparent text-[14px] text-theme-text placeholder:text-theme-textMuted outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="rounded-md p-1 text-theme-textSecondary hover:bg-theme-hover hover:text-theme-text transition-colors"
              >
                <X size={15} />
              </button>
            </div>

            <div className="max-h-[360px] overflow-y-auto py-2">
              {allItems.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-theme-textSecondary">
                  No results found for “{query}”.
                </div>
              ) : (
                Object.entries(groups).map(([group, items]) => (
                  <div key={group} className="mb-1">
                    <p className="px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-theme-textSecondary">
                      {group}
                    </p>
                    {items.map((item) => {
                      const Icon = item.icon
                      const isActive = item._idx === cursor
                      return (
                        <button
                          type="button"
                          key={item.id}
                          onClick={() => handleSelect(item)}
                          onMouseEnter={() => setCursor(item._idx)}
                          className={`flex w-full items-center gap-3 px-4 py-2 text-left transition-colors ${
                            isActive ? "bg-theme-accentSoft" : "hover:bg-theme-hover"
                          }`}
                        >
                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                              isActive
                                ? "border-[var(--accent-border)] bg-theme-surface text-theme-accentText"
                                : "border-theme-border bg-theme-surfaceMuted text-theme-textSecondary"
                            }`}
                          >
                            <Icon size={14} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[13px] font-medium text-theme-text truncate">
                              {item.label}
                            </p>
                            {item.sub && (
                              <p className="text-[11px] text-theme-textSecondary truncate">
                                {item.sub}
                              </p>
                            )}
                          </div>
                          {item.score !== undefined && (
                            <span
                              className={`badge ${
                                item.score >= 80
                                  ? "badge-success"
                                  : item.score >= 60
                                  ? "badge-warning"
                                  : "badge-error"
                              }`}
                            >
                              {item.score}%
                            </span>
                          )}
                          <ArrowRight size={13} className="text-theme-textMuted shrink-0" />
                        </button>
                      )
                    })}
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center gap-4 border-t border-theme-border bg-theme-surfaceMuted px-4 py-2 text-[11px] text-theme-textSecondary">
              <span>↑↓ Navigate</span>
              <span>↵ Open</span>
              <span>Esc Close</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
