import React, { useState, useRef, useEffect, useMemo } from "react"
import {
  Bell,
  Search,
  LogOut,
  Moon,
  Sun,
  Menu,
  User,
  Settings,
  ChevronDown,
  Command,
} from "lucide-react"
import { useNavigate, useLocation } from "react-router-dom"
import axios from "axios"
import NotificationDropdown from "./NotificationDropdown"
import { useAuth } from "../context/AuthContext"
import { useTheme } from "../context/ThemeContext"
import { API_BASE_URL } from "../services/api"
import { motion, AnimatePresence } from "framer-motion"

const ROUTE_TITLES = {
  dashboard: "Dashboard",
  analyzer: "Resume Analyzer",
  resumes: "My Resumes",
  history: "Analysis History",
  results: "ATS Score Report",
  analytics: "ATS Analytics",
  assistant: "AI Career Assistant",
  "cover-letter": "Cover Letter Generator",
  profile: "Profile",
  settings: "Settings",
  preferences: "Settings",
  search: "Search Results",
  matching: "Candidate Matching",
  pipelines: "Pipelines",
}

function getInitials(name, email) {
  const source = (name || email || "U").trim()
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return source.slice(0, 2).toUpperCase()
}

function Header({ notifications = [], onDismissNotifications, onCommandPalette, onOpenMobileMenu }) {
  const { theme, toggleTheme } = useTheme()
  const { user, logout } = useAuth()
  const [bellOpen, setBellOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchLoading, setSearchLoading] = useState(false)
  const [suggestions, setSuggestions] = useState([])
  const navigate = useNavigate()
  const location = useLocation()
  const bellRef = useRef(null)
  const searchRef = useRef(null)
  const profileRef = useRef(null)

  const segment = location.pathname.split("/").filter(Boolean)[0] || "dashboard"
  const pageTitle = ROUTE_TITLES[segment] || "Dashboard"

  const displayName = user?.fullname || user?.name || user?.email?.split("@")[0] || "Account"
  const displayEmail = user?.email || ""
  const avatarSrc = user?.avatar_url
    ? user.avatar_url.startsWith("http")
      ? user.avatar_url
      : `${API_BASE_URL}${user.avatar_url}`
    : null

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (bellRef.current && !bellRef.current.contains(event.target)) setBellOpen(false)
      if (searchRef.current && !searchRef.current.contains(event.target)) setSearchOpen(false)
      if (profileRef.current && !profileRef.current.contains(event.target)) setProfileOpen(false)
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 250)
    return () => clearTimeout(timer)
  }, [searchTerm])

  useEffect(() => {
    if (!debouncedSearch) {
      setSuggestions([])
      return
    }
    let cancelled = false
    const query = debouncedSearch.toLowerCase()

    const fetchSuggestions = async () => {
      setSearchLoading(true)
      try {
        const searchRes = await axios.get(
          `${API_BASE_URL}/api/global-search?q=${encodeURIComponent(debouncedSearch)}`
        )
        const next = []
        const seen = new Set()
        const pushSuggestion = (type, label, id) => {
          const normalized = (label || "").trim()
          if (!normalized || !normalized.toLowerCase().includes(query)) return
          const key = `${type}:${normalized.toLowerCase()}`
          if (seen.has(key)) return
          seen.add(key)
          next.push({ id: key, type, label: normalized, targetId: id })
        }

        ;(searchRes.data?.resumes || []).forEach((analysis) => {
          pushSuggestion("resume", analysis.resume_name, analysis.id)
          pushSuggestion("role", analysis.job_role)
        })
        ;(searchRes.data?.roles || []).forEach((role) => pushSuggestion("role", role))
        ;(searchRes.data?.skills || []).forEach((skill) => pushSuggestion("skill", skill))

        if (!cancelled) {
          setSuggestions(next.slice(0, 8))
          setSearchOpen(true)
        }
      } catch {
        if (!cancelled) setSuggestions([])
      } finally {
        if (!cancelled) setSearchLoading(false)
      }
    }

    fetchSuggestions()
    return () => {
      cancelled = true
    }
  }, [debouncedSearch])

  const suggestionLabels = useMemo(
    () => ({ resume: "Resume", role: "Role", skill: "Skill" }),
    []
  )

  const handleSearchSubmit = (value) => {
    const q = value.trim()
    if (!q) return
    navigate(`/search?q=${encodeURIComponent(q)}`)
    setSearchOpen(false)
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-theme-border bg-theme-surface px-4 sm:px-6 lg:px-8 transition-colors duration-150">
      {/* Left: mobile menu + current page title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-theme-border bg-theme-surface text-theme-textSecondary hover:bg-theme-hover hover:text-theme-text transition-colors"
        >
          <Menu size={18} />
        </button>
        <div className="min-w-0">
          <h1 className="text-[15px] font-semibold text-theme-text tracking-tight truncate">
            {pageTitle}
          </h1>
        </div>
      </div>

      {/* Right: search + controls */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* Desktop search bar */}
        <div className="relative hidden md:block" ref={searchRef}>
          <div className="flex items-center gap-2 w-64 lg:w-80 rounded-lg border border-theme-border bg-theme-bg px-3 py-1.5 focus-within:border-theme-accent focus-within:ring-2 focus-within:ring-theme-accentSoft transition-all">
            <Search size={15} className="text-theme-textSecondary shrink-0" />
            <input
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value)
                setSearchOpen(Boolean(e.target.value.trim()))
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  handleSearchSubmit(searchTerm)
                }
              }}
              onFocus={() => setSearchOpen(Boolean(searchTerm.trim()))}
              placeholder="Search resumes, roles, skills..."
              aria-label="Global search"
              className="w-full bg-transparent text-[13px] text-theme-text placeholder:text-theme-textMuted outline-none"
            />
            <button
              type="button"
              onClick={onCommandPalette}
              title="Open command palette (⌘K)"
              className="inline-flex items-center gap-0.5 rounded border border-theme-border bg-theme-surface px-1.5 py-0.5 text-[10px] font-medium text-theme-textSecondary hover:border-theme-borderStrong transition-colors"
            >
              <Command size={10} />K
            </button>
          </div>

          <AnimatePresence>
            {searchOpen && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.14 }}
                className="absolute right-0 mt-2 w-full min-w-[280px] rounded-xl border border-theme-border bg-theme-surface shadow-modal z-50 max-h-72 overflow-y-auto py-1"
              >
                {searchLoading && (
                  <div className="px-3.5 py-3 text-[12px] text-theme-textSecondary">Searching...</div>
                )}
                {!searchLoading && suggestions.length === 0 && (
                  <div className="px-3.5 py-3 text-[12px] text-theme-textSecondary">
                    No matching resumes, roles, or skills.
                  </div>
                )}
                {!searchLoading &&
                  suggestions.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => {
                        if (item.type === "resume" && item.targetId) {
                          navigate(`/results/${item.targetId}`)
                          setSearchOpen(false)
                        } else {
                          setSearchTerm(item.label)
                          handleSearchSubmit(item.label)
                        }
                      }}
                      className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left hover:bg-theme-hover transition-colors"
                    >
                      <span className="text-[13px] font-medium text-theme-text truncate">
                        {item.label}
                      </span>
                      <span className="badge shrink-0 text-[10px]">
                        {suggestionLabels[item.type] || "Result"}
                      </span>
                    </button>
                  ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Mobile command palette search icon */}
        <button
          type="button"
          onClick={onCommandPalette}
          aria-label="Search"
          className="inline-flex md:hidden h-9 w-9 items-center justify-center rounded-lg border border-theme-border bg-theme-surface text-theme-textSecondary hover:bg-theme-hover hover:text-theme-text transition-colors"
        >
          <Search size={16} />
        </button>

        {/* Theme toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          title={theme === "dark" ? "Light mode" : "Dark mode"}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-theme-border bg-theme-surface text-theme-textSecondary hover:bg-theme-hover hover:text-theme-text transition-colors"
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        {/* Notifications */}
        <div className="relative" ref={bellRef}>
          <button
            type="button"
            onClick={() => setBellOpen((prev) => !prev)}
            aria-label="Notifications"
            aria-expanded={bellOpen}
            className={`relative inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
              bellOpen
                ? "border-theme-accent bg-theme-accentSoft text-theme-accentText"
                : "border-theme-border bg-theme-surface text-theme-textSecondary hover:bg-theme-hover hover:text-theme-text"
            }`}
          >
            <Bell size={16} />
            {notifications.length > 0 && (
              <span
                aria-hidden="true"
                className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-theme-accent"
              />
            )}
          </button>

          <AnimatePresence>
            {bellOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.15 }}
                className="fixed right-4 top-16 sm:absolute sm:right-0 sm:top-full sm:mt-2 w-[calc(100vw-2rem)] max-w-[340px] z-50 rounded-xl border border-theme-border bg-theme-surface shadow-modal overflow-hidden"
              >
                <NotificationDropdown
                  items={notifications}
                  onDismissAll={() => {
                    onDismissNotifications?.()
                    setBellOpen(false)
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="hidden sm:block h-5 w-px bg-theme-border mx-0.5" />

        {/* Profile dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            aria-expanded={profileOpen}
            aria-label="Open profile menu"
            className="flex items-center gap-2 rounded-lg border border-transparent p-1 pr-2 hover:border-theme-border hover:bg-theme-hover transition-colors"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-theme-accentSoft text-[11px] font-semibold text-theme-accentText overflow-hidden">
              {avatarSrc ? (
                <img src={avatarSrc} alt={displayName} className="h-full w-full object-cover" />
              ) : (
                getInitials(displayName, displayEmail)
              )}
            </div>
            <span className="hidden sm:inline max-w-[110px] truncate text-[13px] font-medium text-theme-text">
              {displayName}
            </span>
            <ChevronDown size={14} className="hidden sm:inline text-theme-textSecondary" />
          </button>

          <AnimatePresence>
            {profileOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.14 }}
                className="absolute right-0 mt-2 w-56 rounded-xl border border-theme-border bg-theme-surface p-1.5 shadow-modal z-50"
              >
                <div className="px-2.5 py-2 border-b border-theme-border mb-1">
                  <p className="text-[13px] font-semibold text-theme-text truncate">{displayName}</p>
                  {displayEmail && (
                    <p className="text-[11px] text-theme-textSecondary truncate">{displayEmail}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false)
                    navigate("/profile")
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-theme-text hover:bg-theme-hover transition-colors"
                >
                  <User size={14} className="text-theme-textSecondary" />
                  Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false)
                    navigate("/settings")
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-theme-text hover:bg-theme-hover transition-colors"
                >
                  <Settings size={14} className="text-theme-textSecondary" />
                  Settings
                </button>
                <div className="my-1 border-t border-theme-border" />
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false)
                    logout()
                    navigate("/login")
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-[var(--error)] hover:bg-[var(--error-soft)] transition-colors"
                >
                  <LogOut size={14} />
                  Sign out
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  )
}

export default Header
