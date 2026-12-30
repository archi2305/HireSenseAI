import React, { useEffect, useMemo, useState } from "react"
import {
  Bell,
  Bot,
  CreditCard,
  Download,
  LogOut,
  Moon,
  Palette,
  Save,
  Shield,
  Sun,
  Trash2,
  User,
  UserRoundX,
  Briefcase,
  Lock,
  RefreshCw,
  Loader2,
} from "lucide-react"
import toast from "react-hot-toast"
import api, { API_BASE_URL, rootApi } from "../services/api"
import { useAuth } from "../context/AuthContext"
import { useTheme } from "../context/ThemeContext"
import ConfirmModal from "../components/ConfirmModal"

const LOCAL_PREFS_KEY = "saas_settings_v1"
const ROLE_OPTIONS = [
  "Backend Developer",
  "Frontend Developer",
  "Full Stack Developer",
  "DevOps Engineer",
  "Data Analyst",
  "Data Scientist",
  "Machine Learning Engineer",
  "Mobile Developer",
  "UI/UX Designer",
  "Cloud Engineer",
]

const initialLocalPrefs = {
  ats_strictness: "Standard",
  auto_suggestions: true,
  ai_rewrite: true,
  ai_mode: "Smart",
  tone: "Professional",
  chatbot_memory: true,
  two_fa: false,
  ui_density: "Comfortable",
  weekly_tips: true,
  resume_analysis_alerts: true,
}

function Toggle({ checked, onChange, label, description }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-theme-border bg-theme-bg px-4 py-3">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-theme-text">{label}</p>
        {description && <p className="text-[12px] text-theme-textSecondary mt-0.5">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-150 ${
          checked ? "bg-theme-accent" : "bg-theme-borderStrong"
        }`}
      >
        <span
          className={`absolute top-1 left-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  )
}

function SectionCard({ title, description, children }) {
  return (
    <div className="card p-6 space-y-5">
      <div className="border-b border-theme-border pb-4">
        <h3 className="text-[15px] font-semibold text-theme-text">{title}</h3>
        <p className="mt-0.5 text-[12px] text-theme-textSecondary">{description}</p>
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  )
}

export default function Settings() {
  const { user, logout, refreshUser } = useAuth()
  const { theme, setTheme } = useTheme()
  const [activeSection, setActiveSection] = useState("account")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [confirmState, setConfirmState] = useState(null)
  const [confirmLoading, setConfirmLoading] = useState(false)
  const [usageStats, setUsageStats] = useState({ analyzed: 0, reports: 0 })
  const [passwordForm, setPasswordForm] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  })

  const [form, setForm] = useState({
    fullname: "",
    email: "",
    avatar_url: "",
    job_role: "Backend Developer",
    email_alerts: true,
    weekly_reports: false,
    resume_match_alerts: true,
    ...initialLocalPrefs,
  })

  const sections = useMemo(
    () => [
      { id: "account", label: "Account", icon: User },
      { id: "resume", label: "Resume Defaults", icon: Briefcase },
      { id: "ai", label: "AI Behavior", icon: Bot },
      { id: "notifications", label: "Notifications", icon: Bell },
      { id: "security", label: "Security", icon: Shield },
      { id: "appearance", label: "Appearance", icon: Palette },
      { id: "privacy", label: "Data & Privacy", icon: Lock },
      { id: "billing", label: "Usage & Plan", icon: CreditCard },
    ],
    []
  )

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const [settingsRes, profileRes] = await Promise.all([
          api.get("/settings"),
          api.get("/profile/me"),
        ])
        const localPrefsRaw = localStorage.getItem(LOCAL_PREFS_KEY)
        const localPrefs = localPrefsRaw ? JSON.parse(localPrefsRaw) : {}
        setForm((prev) => ({
          ...prev,
          ...settingsRes.data,
          ...profileRes.data,
          ...initialLocalPrefs,
          ...localPrefs,
          email: profileRes.data.email || settingsRes.data.email || user?.email || "",
          job_role:
            profileRes.data.job_role ||
            settingsRes.data.job_role ||
            localPrefs.job_role ||
            "Backend Developer",
        }))
      } catch {
        toast.error("Could not load server settings. Showing local defaults.")
      } finally {
        setLoading(false)
      }

      try {
        const [activityRes, historyRes] = await Promise.all([
          api.get("/profile/activity"),
          rootApi.get("/analyses"),
        ])
        setUsageStats({
          analyzed: historyRes.data?.length || activityRes.data?.total_analyzed || 0,
          reports: activityRes.data?.reports_generated || 0,
        })
      } catch {
        setUsageStats({ analyzed: 0, reports: 0 })
      }
    }
    bootstrap()
  }, [user?.email])

  useEffect(() => {
    if (loading) return
    const localSubset = {
      ats_strictness: form.ats_strictness,
      auto_suggestions: form.auto_suggestions,
      ai_rewrite: form.ai_rewrite,
      ai_mode: form.ai_mode,
      tone: form.tone,
      chatbot_memory: form.chatbot_memory,
      two_fa: form.two_fa,
      ui_density: form.ui_density,
      weekly_tips: form.weekly_tips,
      resume_analysis_alerts: form.resume_analysis_alerts,
      job_role: form.job_role,
    }
    localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(localSubset))
  }, [form, loading])

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-density",
      form.ui_density === "Compact" ? "compact" : "comfortable"
    )
  }, [form.ui_density])

  const updateField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }))

  const saveAll = async () => {
    setSaving(true)
    const toastId = toast.loading("Saving settings...")
    try {
      await Promise.all([
        api.put("/settings", {
          fullname: form.fullname,
          job_role: form.job_role,
          email_alerts: form.email_alerts,
          weekly_reports: form.weekly_reports,
          resume_match_alerts: form.resume_match_alerts,
          dark_mode: theme === "dark",
        }),
        api.put("/profile/me", {
          fullname: form.fullname,
          job_role: form.job_role,
          email_alerts: form.email_alerts,
          weekly_reports: form.weekly_reports,
        }),
      ])
      toast.success("Settings saved.", { id: toastId })
      refreshUser?.()
    } catch {
      toast.error("Unable to save settings.", { id: toastId })
    } finally {
      setSaving(false)
    }
  }

  const uploadAvatar = async (file) => {
    if (!file) return
    const fd = new FormData()
    fd.append("file", file)
    try {
      const res = await api.post("/profile/avatar", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      updateField("avatar_url", res.data.avatar_url)
      toast.success("Profile photo updated.")
      refreshUser?.()
    } catch {
      toast.error("Avatar upload failed.")
    }
  }

  const changePassword = async () => {
    if (!passwordForm.current_password || !passwordForm.new_password) {
      toast.error("Fill in both current and new password.")
      return
    }
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      toast.error("Passwords do not match.")
      return
    }
    try {
      await api.post("/profile/change-password", {
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password,
      })
      setPasswordForm({ current_password: "", new_password: "", confirm_password: "" })
      toast.success("Password updated.")
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Password update failed.")
    }
  }

  const runConfirmedAction = async () => {
    if (!confirmState) return
    setConfirmLoading(true)
    try {
      await confirmState.action()
      setConfirmState(null)
    } finally {
      setConfirmLoading(false)
    }
  }

  const downloadData = async () => {
    try {
      const res = await api.get("/settings/export-data")
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: "application/json" })
      const href = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = href
      anchor.download = "hiresense-data-export.json"
      anchor.click()
      URL.revokeObjectURL(href)
      toast.success("Export downloaded.")
    } catch {
      toast.error("Data export failed.")
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 size={24} className="animate-spin text-theme-accent" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[1240px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="page-eyebrow">Account</p>
          <h2 className="page-title mt-1">Settings</h2>
          <p className="page-subtitle mt-1">
            Configure your account, analysis preferences, appearance, and privacy controls.
          </p>
        </div>
        <button type="button" onClick={saveAll} disabled={saving} className="btn btn-primary w-fit">
          <Save size={14} />
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>

      <div className="flex flex-col gap-6 md:flex-row">
        <aside className="md:w-[230px] shrink-0">
          <nav className="card p-2 flex md:flex-col gap-1 overflow-x-auto">
            {sections.map((section) => {
              const Icon = section.icon
              const active = activeSection === section.id
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setActiveSection(section.id)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                    active
                      ? "bg-theme-accentSoft text-theme-accentText"
                      : "text-theme-textSecondary hover:bg-theme-hover hover:text-theme-text"
                  }`}
                >
                  <Icon size={15} />
                  <span>{section.label}</span>
                </button>
              )
            })}
          </nav>
        </aside>

        <div className="flex-1 min-w-0 space-y-5">
          {activeSection === "account" && (
            <SectionCard title="Account Settings" description="Manage your profile identity and credentials.">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">Full Name</label>
                  <input
                    className="input"
                    value={form.fullname || ""}
                    onChange={(e) => updateField("fullname", e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">Email Address (Read-only)</label>
                  <input className="input" value={form.email || ""} disabled />
                </div>
              </div>

              <div className="flex flex-col gap-3 rounded-lg border border-theme-border bg-theme-bg p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  {form.avatar_url ? (
                    <img
                      src={`${API_BASE_URL}${form.avatar_url}`}
                      alt="Profile"
                      className="h-11 w-11 rounded-lg object-cover border border-theme-border"
                    />
                  ) : (
                    <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-theme-accentSoft text-theme-accentText">
                      <User size={18} />
                    </div>
                  )}
                  <div>
                    <p className="text-[13px] font-medium text-theme-text">Profile photo</p>
                    <p className="text-[12px] text-theme-textSecondary">PNG or JPG image</p>
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => uploadAvatar(e.target.files?.[0])}
                  className="text-[12px] text-theme-textSecondary file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-theme-border file:bg-theme-surface file:px-3 file:py-1.5 file:text-[12px] file:font-medium file:text-theme-text"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3 pt-2">
                <input
                  type="password"
                  placeholder="Current password"
                  value={passwordForm.current_password}
                  onChange={(e) => setPasswordForm((p) => ({ ...p, current_password: e.target.value }))}
                  className="input"
                />
                <input
                  type="password"
                  placeholder="New password"
                  value={passwordForm.new_password}
                  onChange={(e) => setPasswordForm((p) => ({ ...p, new_password: e.target.value }))}
                  className="input"
                />
                <input
                  type="password"
                  placeholder="Confirm password"
                  value={passwordForm.confirm_password}
                  onChange={(e) => setPasswordForm((p) => ({ ...p, confirm_password: e.target.value }))}
                  className="input"
                />
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button type="button" onClick={changePassword} className="btn btn-secondary">
                  Change Password
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmState({
                      title: "Delete account permanently",
                      description: "Are you sure? Your account and saved settings will be permanently removed.",
                      confirmLabel: "Delete Account",
                      action: async () => {
                        try {
                          await api.delete("/auth/delete-account")
                          logout()
                          toast.success("Account deleted.")
                        } catch {
                          toast.error("Account deletion failed.")
                        }
                      },
                    })
                  }
                  className="btn btn-danger"
                >
                  <UserRoundX size={14} />
                  Delete Account
                </button>
              </div>
            </SectionCard>
          )}

          {activeSection === "resume" && (
            <SectionCard title="Resume Analysis Defaults" description="Default scoring options for new uploads.">
              <div>
                <label className="label">Default Target Role</label>
                <select
                  className="input"
                  value={form.job_role}
                  onChange={(e) => updateField("job_role", e.target.value)}
                >
                  {ROLE_OPTIONS.map((role) => (
                    <option key={role} value={role}>{role}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">ATS Strictness</label>
                <select
                  className="input"
                  value={form.ats_strictness}
                  onChange={(e) => updateField("ats_strictness", e.target.value)}
                >
                  <option>Basic</option>
                  <option>Standard</option>
                  <option>Strict</option>
                </select>
              </div>
              <Toggle
                label="Automatic improvement suggestions"
                description="Generate improvement tips on every completed scan."
                checked={form.auto_suggestions}
                onChange={(v) => updateField("auto_suggestions", v)}
              />
              <Toggle
                label="Bullet rewrite assistance"
                description="Include before-and-after bullet point rewrites in reports."
                checked={form.ai_rewrite}
                onChange={(v) => updateField("ai_rewrite", v)}
              />
            </SectionCard>
          )}

          {activeSection === "ai" && (
            <SectionCard title="AI Behavior" description="Adjust response mode and writing tone.">
              <div>
                <label className="label">Assistant Mode</label>
                <select
                  className="input"
                  value={form.ai_mode}
                  onChange={(e) => updateField("ai_mode", e.target.value)}
                >
                  <option>Fast</option>
                  <option>Smart</option>
                </select>
              </div>
              <div>
                <label className="label">Default Tone</label>
                <select
                  className="input"
                  value={form.tone}
                  onChange={(e) => updateField("tone", e.target.value)}
                >
                  <option>Professional</option>
                  <option>Confident</option>
                  <option>Concise</option>
                </select>
              </div>
              <Toggle
                label="Conversation context memory"
                description="Pass recent chat messages to keep assistant answers relevant."
                checked={form.chatbot_memory}
                onChange={(v) => updateField("chatbot_memory", v)}
              />
            </SectionCard>
          )}

          {activeSection === "notifications" && (
            <SectionCard title="Notifications" description="Choose which alerts and summaries you receive.">
              <Toggle
                label="Email alerts"
                checked={form.email_alerts}
                onChange={(v) => updateField("email_alerts", v)}
              />
              <Toggle
                label="Resume analysis alerts"
                checked={form.resume_match_alerts}
                onChange={(v) => updateField("resume_match_alerts", v)}
              />
              <Toggle
                label="Weekly summary tips"
                checked={form.weekly_tips}
                onChange={(v) => updateField("weekly_tips", v)}
              />
            </SectionCard>
          )}

          {activeSection === "security" && (
            <SectionCard title="Security" description="Protect access to your account and active sessions.">
              <Toggle
                label="Two-factor authentication (preference)"
                checked={form.two_fa}
                onChange={(v) => updateField("two_fa", v)}
              />
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveSection("account")}
                  className="btn btn-secondary"
                >
                  Change Password
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmState({
                      title: "Sign out of all sessions",
                      description: "This will end your active session across all devices.",
                      confirmLabel: "Sign out all",
                      variant: "primary",
                      action: async () => {
                        try {
                          await api.post("/auth/logout-all-sessions")
                          logout()
                          toast.success("Signed out from all sessions.")
                        } catch {
                          toast.error("Unable to sign out all sessions.")
                        }
                      },
                    })
                  }
                  className="btn btn-secondary"
                >
                  <LogOut size={14} />
                  Sign out all sessions
                </button>
              </div>
            </SectionCard>
          )}

          {activeSection === "appearance" && (
            <SectionCard title="Appearance" description="Choose your default theme and layout density.">
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
                    theme === "light"
                      ? "border-theme-accent bg-theme-accentSoft text-theme-accentText"
                      : "border-theme-border bg-theme-bg text-theme-textSecondary hover:text-theme-text"
                  }`}
                >
                  <Sun size={18} />
                  <div>
                    <p className="text-[13px] font-medium">Light mode</p>
                    <p className="text-[11px] opacity-80">Neutral off-white canvas (default)</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
                    theme === "dark"
                      ? "border-theme-accent bg-theme-accentSoft text-theme-accentText"
                      : "border-theme-border bg-theme-bg text-theme-textSecondary hover:text-theme-text"
                  }`}
                >
                  <Moon size={18} />
                  <div>
                    <p className="text-[13px] font-medium">Dark mode</p>
                    <p className="text-[11px] opacity-80">Charcoal surfaces with lavender accents</p>
                  </div>
                </button>
              </div>

              <div>
                <label className="label">Interface Density</label>
                <select
                  className="input"
                  value={form.ui_density}
                  onChange={(e) => updateField("ui_density", e.target.value)}
                >
                  <option>Comfortable</option>
                  <option>Compact</option>
                </select>
              </div>
            </SectionCard>
          )}

          {activeSection === "privacy" && (
            <SectionCard title="Data & Privacy" description="Export or manage stored resume analysis records.">
              <div className="flex flex-wrap gap-2.5">
                <button type="button" onClick={downloadData} className="btn btn-secondary">
                  <Download size={14} />
                  Export my data
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmState({
                      title: "Clear analysis history",
                      description: "This will clear your stored analysis history from the database.",
                      confirmLabel: "Clear History",
                      action: async () => {
                        try {
                          await api.delete("/settings/clear-history")
                          toast.success("History cleared.")
                        } catch {
                          toast.error("Failed to clear history.")
                        }
                      },
                    })
                  }
                  className="btn btn-secondary"
                >
                  <RefreshCw size={14} />
                  Clear history
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmState({
                      title: "Delete all uploaded resumes",
                      description: "All uploaded resumes and reports will be permanently deleted.",
                      confirmLabel: "Delete All",
                      action: async () => {
                        try {
                          await api.delete("/settings/delete-all-resumes")
                          toast.success("All resumes deleted.")
                        } catch {
                          toast.error("Failed to delete resumes.")
                        }
                      },
                    })
                  }
                  className="btn btn-danger"
                >
                  <Trash2 size={14} />
                  Delete all resumes
                </button>
              </div>
            </SectionCard>
          )}

          {activeSection === "billing" && (
            <SectionCard title="Usage & Plan" description="Workspace tier and real usage metrics.">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-lg border border-theme-border bg-theme-bg p-4">
                  <p className="text-[12px] text-theme-textSecondary">Current Plan</p>
                  <p className="mt-1 text-[20px] font-semibold text-theme-text">Standard</p>
                </div>
                <div className="rounded-lg border border-theme-border bg-theme-bg p-4">
                  <p className="text-[12px] text-theme-textSecondary">Resumes Analyzed</p>
                  <p className="mt-1 text-[20px] font-semibold text-theme-text tabular-nums">
                    {usageStats.analyzed}
                  </p>
                </div>
                <div className="rounded-lg border border-theme-border bg-theme-bg p-4">
                  <p className="text-[12px] text-theme-textSecondary">Reports Generated</p>
                  <p className="mt-1 text-[20px] font-semibold text-theme-text tabular-nums">
                    {usageStats.reports}
                  </p>
                </div>
              </div>
            </SectionCard>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant || "danger"}
        loading={confirmLoading}
        onConfirm={runConfirmedAction}
        onClose={() => setConfirmState(null)}
      />
    </div>
  )
}
