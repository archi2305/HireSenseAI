import { Routes, Route, Navigate, useLocation } from "react-router-dom"
import { Toaster } from "react-hot-toast"
import { AnimatePresence } from "framer-motion"
import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { AuthProvider, useAuth } from "./context/AuthContext"
import { DashboardProvider } from "./context/DashboardContext"
import { AnalysisProvider } from "./context/AnalysisContext"
import PageTransition from "./components/PageTransition"
import CommandPalette from "./components/CommandPalette"
import FloatingChatbot from "./components/FloatingChatbot"

import Sidebar from "./components/sidebar"
import Header from "./components/Header"
import Login from "./pages/Login"
import Signup from "./pages/Signup"
import Dashboard from "./pages/Dashboard"
import Analyzer from "./pages/Analyzer"
import MyResumesPage from "./pages/MyResumesPage"
import History from "./pages/History"
import Results from "./pages/Results"
import Analytics from "./pages/Analytics"
import Assistant from "./pages/Assistant"
import CoverLetter from "./pages/CoverLetter"
import SearchResults from "./pages/SearchResults"
import CandidateMatching from "./pages/CandidateMatching"
import Pipelines from "./pages/Pipelines"
import Settings from "./pages/Settings"
import OAuthSuccess from "./pages/OAuthSuccess"
import ForgotPassword from "./pages/ForgotPassword"
import ResetPassword from "./pages/ResetPassword"
import Profile from "./pages/Profile"

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-theme-bg">
        <div className="flex items-center gap-2.5 text-[13px] font-medium text-theme-textSecondary">
          <Loader2 size={18} className="animate-spin text-theme-accent" />
          Loading workspace...
        </div>
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />
  return children
}

function Layout() {
  const location = useLocation()
  const [cmdOpen, setCmdOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("sidebar_collapsed") === "true"
    } catch {
      return false
    }
  })
  const [notifications, setNotifications] = useState([
    {
      id: 1,
      type: "success",
      title: "Workspace ready",
      message: "Your resume intelligence workspace is connected and ready for analysis.",
      time: "Just now",
    },
    {
      id: 2,
      type: "info",
      title: "Quick shortcut",
      message: "Press Ctrl+K or Cmd+K anytime to jump to pages, resumes, or actions.",
      time: "Tip",
    },
  ])

  const handleToggleCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem("sidebar_collapsed", String(next))
      } catch {
        // ignore storage failures
      }
      return next
    })
  }

  // Global keyboard shortcut: Cmd/Ctrl + K or "/"
  useEffect(() => {
    const handler = (e) => {
      const tag = e.target?.tagName
      const isEditable = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setCmdOpen((prev) => !prev)
      } else if (e.key === "/" && !isEditable) {
        e.preventDefault()
        setCmdOpen(true)
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [])

  return (
    <div className="flex h-screen w-full overflow-hidden bg-theme-bg text-theme-text">
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />

      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header
          notifications={notifications}
          onDismissNotifications={() => setNotifications([])}
          onCommandPalette={() => setCmdOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
        <main className="flex-1 overflow-y-auto overflow-x-hidden">
          <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
              <Route path="dashboard" element={<PageTransition><Dashboard /></PageTransition>} />
              <Route path="analyzer" element={<PageTransition><Analyzer /></PageTransition>} />
              <Route path="resumes" element={<PageTransition><MyResumesPage /></PageTransition>} />
              <Route path="results/:id" element={<PageTransition><Results /></PageTransition>} />
              <Route path="results" element={<Navigate to="/history" replace />} />
              <Route path="history" element={<PageTransition><History /></PageTransition>} />
              <Route path="analytics" element={<PageTransition><Analytics /></PageTransition>} />
              <Route path="assistant" element={<PageTransition><Assistant /></PageTransition>} />
              <Route path="cover-letter" element={<PageTransition><CoverLetter /></PageTransition>} />
              <Route path="search" element={<PageTransition><SearchResults /></PageTransition>} />
              <Route path="matching" element={<PageTransition><CandidateMatching /></PageTransition>} />
              <Route path="pipelines" element={<PageTransition><Pipelines /></PageTransition>} />
              <Route path="profile" element={<PageTransition><Profile /></PageTransition>} />
              <Route path="preferences" element={<PageTransition><Settings /></PageTransition>} />
              <Route path="settings" element={<PageTransition><Settings /></PageTransition>} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </AnimatePresence>
        </main>
      </div>

      <FloatingChatbot />
    </div>
  )
}

function App() {
  return (
    <AuthProvider>
      <DashboardProvider>
        <AnalysisProvider>
          <Toaster
            position="top-right"
            containerStyle={{ zIndex: 1300, top: 16, right: 16 }}
            toastOptions={{
              duration: 3500,
              style: {
                background: "var(--surface)",
                color: "var(--text)",
                border: "1px solid var(--border)",
                borderRadius: "10px",
                fontSize: "13px",
                boxShadow: "var(--shadow-md)",
                padding: "10px 14px",
              },
              success: {
                iconTheme: { primary: "var(--success)", secondary: "#FFFFFF" },
              },
              error: {
                iconTheme: { primary: "var(--error)", secondary: "#FFFFFF" },
              },
            }}
          />
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/oauth-success" element={<OAuthSuccess />} />

            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            />
          </Routes>
        </AnalysisProvider>
      </DashboardProvider>
    </AuthProvider>
  )
}

export default App
