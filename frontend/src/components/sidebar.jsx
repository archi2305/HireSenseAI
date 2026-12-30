import React, { useEffect, useRef, useState } from "react"
import {
  LayoutDashboard,
  FileSearch,
  FolderOpen,
  History,
  BarChart3,
  MessageSquare,
  FilePenLine,
  User,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  LogOut,
  X,
  Briefcase,
} from "lucide-react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { AnimatePresence, motion } from "framer-motion"
import { useAuth } from "../context/AuthContext"
import { API_BASE_URL } from "../services/api"

const NAV_GROUPS = [
  {
    label: "Workspace",
    items: [
      { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
      { name: "Resume Analyzer", path: "/analyzer", icon: FileSearch },
      { name: "My Resumes", path: "/resumes", icon: FolderOpen },
      { name: "Analysis History", path: "/history", icon: History },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { name: "ATS Analytics", path: "/analytics", icon: BarChart3 },
      { name: "AI Career Assistant", path: "/assistant", icon: MessageSquare },
      { name: "Cover Letter", path: "/cover-letter", icon: FilePenLine },
    ],
  },
  {
    label: "Account",
    items: [
      { name: "Profile", path: "/profile", icon: User },
      { name: "Settings", path: "/settings", icon: Settings, matchAlso: ["/preferences"] },
    ],
  },
]

function getInitials(name, email) {
  const source = (name || email || "U").trim()
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return source.slice(0, 2).toUpperCase()
}

function SidebarContent({ collapsed, onToggleCollapse, mobile = false, onCloseMobile }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener("mousedown", handleOutside)
    return () => document.removeEventListener("mousedown", handleOutside)
  }, [])

  const displayName = user?.fullname || user?.name || user?.email?.split("@")[0] || "Account"
  const displayEmail = user?.email || "Signed in"
  const avatarSrc = user?.avatar_url
    ? user.avatar_url.startsWith("http")
      ? user.avatar_url
      : `${API_BASE_URL}${user.avatar_url}`
    : null

  const isRouteActive = (item) => {
    if (location.pathname === item.path) return true
    if (item.path === "/history" && location.pathname.startsWith("/results")) return true
    if (item.matchAlso?.some((p) => location.pathname === p)) return true
    return false
  }

  return (
    <div
      className="flex h-full flex-col bg-[var(--sidebar)] text-[var(--sidebar-text)] border-r border-[var(--sidebar-border)] select-none"
      style={{
        width: mobile ? 264 : collapsed ? 72 : 248,
        transition: "width 200ms ease",
      }}
    >
      {/* Brand header */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-[var(--sidebar-border)] ${
          collapsed && !mobile ? "justify-center px-2" : "justify-between px-4"
        }`}
      >
        <Link
          to="/dashboard"
          onClick={() => mobile && onCloseMobile?.()}
          className="flex items-center gap-2.5 min-w-0"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-white">
            <Briefcase size={16} strokeWidth={2} />
          </div>
          {(!collapsed || mobile) && (
            <div className="min-w-0">
              <p className="text-[14px] font-semibold tracking-tight text-white leading-tight truncate">
                HireSense AI
              </p>
              <p className="text-[11px] text-[var(--sidebar-muted)] leading-tight truncate">
                Recruitment Suite
              </p>
            </div>
          )}
        </Link>

        {mobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover)] hover:text-white transition-colors"
          >
            <X size={18} />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="rounded-md p-1.5 text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover)] hover:text-white transition-colors"
            >
              <ChevronLeft size={16} />
            </button>
          )
        )}
      </div>

      {/* Expand button when collapsed on desktop */}
      {!mobile && collapsed && (
        <div className="flex justify-center pt-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="rounded-md p-1.5 text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover)] hover:text-white transition-colors"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {(!collapsed || mobile) && (
              <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--sidebar-muted)]">
                {group.label}
              </p>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon
                const active = isRouteActive(item)
                return (
                  <li key={item.path}>
                    <Link
                      to={item.path}
                      onClick={() => mobile && onCloseMobile?.()}
                      title={collapsed && !mobile ? item.name : undefined}
                      className={`group relative flex items-center rounded-lg text-[13px] font-medium transition-colors duration-150 ${
                        collapsed && !mobile ? "justify-center p-2.5" : "gap-3 px-2.5 py-2"
                      } ${
                        active
                          ? "bg-[var(--sidebar-active)] text-white"
                          : "text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover)] hover:text-white"
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[var(--accent)]"
                        />
                      )}
                      <Icon
                        size={17}
                        strokeWidth={active ? 2 : 1.75}
                        className={active ? "text-[#C5B3E6] shrink-0" : "shrink-0"}
                      />
                      {(!collapsed || mobile) && <span className="truncate">{item.name}</span>}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Profile dropdown footer */}
      <div
        ref={menuRef}
        className="relative shrink-0 border-t border-[var(--sidebar-border)] p-3"
      >
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.15 }}
              className={`absolute bottom-full mb-2 z-50 rounded-xl border border-[var(--sidebar-border)] bg-[#2B2B34] p-1.5 shadow-modal ${
                collapsed && !mobile ? "left-2 w-52" : "left-3 right-3"
              }`}
            >
              <div className="px-2.5 py-2 border-b border-[var(--sidebar-border)] mb-1">
                <p className="text-[12px] font-semibold text-white truncate">{displayName}</p>
                <p className="text-[11px] text-[var(--sidebar-muted)] truncate">{displayEmail}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  mobile && onCloseMobile?.()
                  navigate("/profile")
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12px] font-medium text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)] transition-colors"
              >
                <User size={14} className="text-[var(--sidebar-muted)]" />
                View Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  mobile && onCloseMobile?.()
                  navigate("/settings")
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12px] font-medium text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)] transition-colors"
              >
                <Settings size={14} className="text-[var(--sidebar-muted)]" />
                Settings
              </button>
              <div className="my-1 border-t border-[var(--sidebar-border)]" />
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  logout()
                  navigate("/login")
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12px] font-medium text-[#FCA5A5] hover:bg-red-500/15 transition-colors"
              >
                <LogOut size={14} />
                Sign out
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-label="Open account menu"
          className={`flex w-full items-center rounded-lg p-2 transition-colors hover:bg-[var(--sidebar-hover)] ${
            collapsed && !mobile ? "justify-center" : "gap-2.5"
          }`}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)]/20 border border-[var(--accent)]/35 text-[11px] font-semibold text-[#DDD2F2] overflow-hidden">
            {avatarSrc ? (
              <img src={avatarSrc} alt={displayName} className="h-full w-full object-cover" />
            ) : (
              getInitials(displayName, displayEmail)
            )}
          </div>
          {(!collapsed || mobile) && (
            <>
              <div className="flex-1 min-w-0 text-left">
                <p className="text-[12px] font-medium text-white truncate leading-tight">
                  {displayName}
                </p>
                <p className="text-[11px] text-[var(--sidebar-muted)] truncate leading-tight">
                  {displayEmail}
                </p>
              </div>
              <ChevronUp
                size={14}
                className={`shrink-0 text-[var(--sidebar-muted)] transition-transform duration-150 ${
                  menuOpen ? "rotate-180" : ""
                }`}
              />
            </>
          )}
        </button>
      </div>
    </div>
  )
}

function Sidebar({ collapsed = false, onToggleCollapse, mobileOpen = false, onCloseMobile }) {
  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block h-full shrink-0 z-30">
        <SidebarContent collapsed={collapsed} onToggleCollapse={onToggleCollapse} />
      </aside>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="relative z-10 h-full shadow-modal"
            >
              <SidebarContent
                collapsed={false}
                mobile
                onCloseMobile={onCloseMobile}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}

export default Sidebar
