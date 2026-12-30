import React, { useState, useEffect, useRef } from "react"
import {
  User,
  Mail,
  Briefcase,
  Camera,
  Shield,
  Bell,
  Save,
  Trash2,
  Sliders,
  LogOut,
  Download,
  Lock,
  FileText,
  CheckCircle2,
  Loader2,
  X,
} from "lucide-react"
import { useAuth } from "../context/AuthContext"
import toast from "react-hot-toast"
import api, { API_BASE_URL } from "../services/api"
import { useNavigate } from "react-router-dom"
import ConfirmModal from "../components/ConfirmModal"

export default function Profile() {
  const { logout, refreshUser } = useAuth()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)

  const [activeTab, setActiveTab] = useState("personal")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deletingAccount, setDeletingAccount] = useState(false)

  const [profile, setProfile] = useState({
    fullname: "",
    email: "",
    company: "",
    job_role: "",
    bio: "",
    avatar_url: "",
    preferred_roles: [],
    preferred_skills: [],
    email_alerts: true,
    weekly_reports: false,
  })

  const [activity, setActivity] = useState({
    total_analyzed: 0,
    reports_generated: 0,
    last_login: "",
  })

  const [passwords, setPasswords] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  })

  const [roleInput, setRoleInput] = useState("")
  const [skillInput, setSkillInput] = useState("")

  useEffect(() => {
    const load = async () => {
      try {
        const [profileRes, activityRes] = await Promise.allSettled([
          api.get("/profile/me"),
          api.get("/profile/activity"),
        ])
        if (profileRes.status === "fulfilled") {
          setProfile((prev) => ({
            ...prev,
            ...profileRes.value.data,
            preferred_roles: Array.isArray(profileRes.value.data?.preferred_roles)
              ? profileRes.value.data.preferred_roles
              : [],
            preferred_skills: Array.isArray(profileRes.value.data?.preferred_skills)
              ? profileRes.value.data.preferred_skills
              : [],
          }))
        } else {
          toast.error("Failed to load profile data.")
        }
        if (activityRes.status === "fulfilled") {
          setActivity(activityRes.value.data)
        }
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const completionScore = () => {
    const fields = ["fullname", "email", "company", "job_role", "bio", "avatar_url"]
    const filled = fields.filter((f) => Boolean(profile[f] && String(profile[f]).trim())).length
    return Math.round((filled / fields.length) * 100)
  }

  const handleProfileChange = (e) => {
    const value = e.target.type === "checkbox" ? e.target.checked : e.target.value
    setProfile((prev) => ({ ...prev, [e.target.name]: value }))
  }

  const handleSaveProfile = async () => {
    setSaving(true)
    try {
      await api.put("/profile/me", {
        fullname: profile.fullname,
        company: profile.company,
        job_role: profile.job_role,
        bio: profile.bio,
        preferred_roles: profile.preferred_roles,
        preferred_skills: profile.preferred_skills,
        email_alerts: profile.email_alerts,
        weekly_reports: profile.weekly_reports,
      })
      toast.success("Profile updated.")
      refreshUser?.()
    } catch {
      toast.error("Unable to update profile.")
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const formData = new FormData()
    formData.append("file", file)
    const toastId = toast.loading("Uploading photo...")
    try {
      const res = await api.post("/profile/avatar", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      setProfile((prev) => ({ ...prev, avatar_url: res.data.avatar_url }))
      toast.success("Profile photo updated.", { id: toastId })
      refreshUser?.()
    } catch {
      toast.error("Photo upload failed.", { id: toastId })
    }
  }

  const handleAddTag = (e, type) => {
    if (e.key !== "Enter") return
    e.preventDefault()
    if (type === "role" && roleInput.trim()) {
      setProfile((prev) => ({
        ...prev,
        preferred_roles: [...prev.preferred_roles, roleInput.trim()],
      }))
      setRoleInput("")
    } else if (type === "skill" && skillInput.trim()) {
      setProfile((prev) => ({
        ...prev,
        preferred_skills: [...prev.preferred_skills, skillInput.trim()],
      }))
      setSkillInput("")
    }
  }

  const removeTag = (type, index) => {
    const key = type === "role" ? "preferred_roles" : "preferred_skills"
    setProfile((prev) => ({
      ...prev,
      [key]: prev[key].filter((_, idx) => idx !== index),
    }))
  }

  const handlePasswordChange = async (e) => {
    e.preventDefault()
    if (passwords.new_password !== passwords.confirm_password) {
      toast.error("New passwords do not match.")
      return
    }
    const toastId = toast.loading("Updating password...")
    try {
      await api.post("/profile/change-password", {
        current_password: passwords.current_password,
        new_password: passwords.new_password,
      })
      toast.success("Password updated.", { id: toastId })
      setPasswords({ current_password: "", new_password: "", confirm_password: "" })
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to update password.", { id: toastId })
    }
  }

  const handleDeleteAccount = async () => {
    setDeletingAccount(true)
    try {
      await api.delete("/auth/delete-account")
      setDeleteModalOpen(false)
      logout()
      navigate("/login")
    } catch {
      toast.error("Failed to delete account.")
    } finally {
      setDeletingAccount(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 size={24} className="animate-spin text-theme-accent" />
      </div>
    )
  }

  const score = completionScore()
  const tabs = [
    { id: "personal", label: "Personal Info", icon: User },
    { id: "preferences", label: "Preferences", icon: Sliders },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "security", label: "Security", icon: Shield },
  ]

  return (
    <div className="mx-auto max-w-[1160px] space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header card */}
      <div className="card p-6 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative shrink-0">
            <div className="h-16 w-16 rounded-xl border border-theme-border bg-theme-accentSoft flex items-center justify-center overflow-hidden text-theme-accentText">
              {profile.avatar_url ? (
                <img
                  src={`${API_BASE_URL}${profile.avatar_url}`}
                  alt={profile.fullname || "Profile avatar"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <User size={28} />
              )}
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Upload profile photo"
              className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-lg border border-theme-border bg-theme-surface text-theme-textSecondary hover:text-theme-accent shadow-subtle transition-colors"
            >
              <Camera size={13} />
            </button>
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept="image/*"
              onChange={handleAvatarUpload}
            />
          </div>

          <div className="min-w-0">
            <h2 className="text-[20px] font-semibold text-theme-text truncate">
              {profile.fullname || "Your Profile"}
            </h2>
            <p className="text-[13px] text-theme-textSecondary truncate">
              {profile.job_role || "Role not set"}
              {profile.company ? ` at ${profile.company}` : ""}
            </p>
            <p className="text-[12px] text-theme-textMuted truncate">{profile.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const link = document.createElement("a")
              link.href = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(profile, null, 2))}`
              link.download = "profile-export.json"
              link.click()
            }}
            className="btn btn-secondary"
          >
            <Download size={14} />
            Export
          </button>
          <button type="button" onClick={handleSaveProfile} disabled={saving} className="btn btn-primary">
            <Save size={14} />
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
        {/* Sidebar */}
        <div className="space-y-4">
          <div className="card p-4">
            <div className="flex items-center justify-between text-[12px] mb-2">
              <span className="font-medium text-theme-text">Profile completion</span>
              <span className="font-semibold text-theme-accentText tabular-nums">{score}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-theme-surfaceMuted overflow-hidden">
              <div
                className="h-full rounded-full bg-theme-accent transition-all duration-300"
                style={{ width: `${score}%` }}
              />
            </div>
          </div>

          <nav className="card p-2 space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                    active
                      ? "bg-theme-accentSoft text-theme-accentText"
                      : "text-theme-textSecondary hover:bg-theme-hover hover:text-theme-text"
                  }`}
                >
                  <Icon size={15} />
                  {tab.label}
                </button>
              )
            })}
          </nav>

          <button
            type="button"
            onClick={() => {
              logout()
              navigate("/login")
            }}
            className="btn btn-danger w-full justify-center"
          >
            <LogOut size={14} />
            Sign out
          </button>
        </div>

        {/* Main panel */}
        <div className="md:col-span-3 space-y-5">
          {activeTab === "personal" && (
            <>
              <div className="card p-6 space-y-5">
                <div className="border-b border-theme-border pb-4">
                  <h3 className="text-[15px] font-semibold text-theme-text">Personal Information</h3>
                  <p className="mt-0.5 text-[12px] text-theme-textSecondary">
                    Update your identity and role details shown across the workspace.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label">Full Name</label>
                    <div className="relative">
                      <User size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-theme-textSecondary" />
                      <input
                        type="text"
                        name="fullname"
                        value={profile.fullname || ""}
                        onChange={handleProfileChange}
                        className="input pl-9"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="label">Email Address</label>
                    <div className="relative">
                      <Mail size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-theme-textSecondary" />
                      <input
                        type="email"
                        name="email"
                        value={profile.email || ""}
                        disabled
                        className="input pl-9"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="label">Company</label>
                    <div className="relative">
                      <Briefcase size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-theme-textSecondary" />
                      <input
                        type="text"
                        name="company"
                        placeholder="e.g. Acme Corp"
                        value={profile.company || ""}
                        onChange={handleProfileChange}
                        className="input pl-9"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="label">Job Title</label>
                    <div className="relative">
                      <User size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-theme-textSecondary" />
                      <input
                        type="text"
                        name="job_role"
                        placeholder="e.g. Technical Recruiter"
                        value={profile.job_role || ""}
                        onChange={handleProfileChange}
                        className="input pl-9"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[12px] font-medium text-theme-textSecondary">Bio</label>
                    <span className="text-[11px] text-theme-textMuted">
                      {(profile.bio || "").length}/200
                    </span>
                  </div>
                  <textarea
                    name="bio"
                    value={profile.bio || ""}
                    onChange={handleProfileChange}
                    maxLength={200}
                    rows={3}
                    placeholder="Write a short professional summary..."
                    className="input resize-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="card p-5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-theme-accentSoft text-theme-accentText mb-3">
                    <FileText size={16} />
                  </div>
                  <p className="text-[22px] font-semibold text-theme-text tabular-nums">
                    {activity.total_analyzed ?? 0}
                  </p>
                  <p className="text-[12px] text-theme-textSecondary">Resumes analyzed</p>
                </div>
                <div className="card p-5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--success-soft)] text-[var(--success)] mb-3">
                    <CheckCircle2 size={16} />
                  </div>
                  <p className="text-[22px] font-semibold text-theme-text tabular-nums">
                    {activity.reports_generated ?? 0}
                  </p>
                  <p className="text-[12px] text-theme-textSecondary">Reports generated</p>
                </div>
                <div className="card p-5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-theme-surfaceMuted text-theme-textSecondary mb-3">
                    <User size={16} />
                  </div>
                  <p className="text-[13px] font-semibold text-theme-text">
                    {activity.last_login
                      ? new Date(activity.last_login).toLocaleString(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })
                      : "Active now"}
                  </p>
                  <p className="text-[12px] text-theme-textSecondary">Last login</p>
                </div>
              </div>
            </>
          )}

          {activeTab === "preferences" && (
            <div className="card p-6 space-y-6">
              <div className="border-b border-theme-border pb-4">
                <h3 className="text-[15px] font-semibold text-theme-text">Recruitment Preferences</h3>
                <p className="mt-0.5 text-[12px] text-theme-textSecondary">
                  Press Enter after typing to add preferred roles or required technical skills.
                </p>
              </div>

              <div className="space-y-2.5">
                <label className="label">Preferred Roles</label>
                <div className="flex flex-wrap gap-2">
                  {profile.preferred_roles.map((role, i) => (
                    <span key={`${role}-${i}`} className="badge badge-accent gap-1.5">
                      {role}
                      <button
                        type="button"
                        onClick={() => removeTag("role", i)}
                        aria-label={`Remove ${role}`}
                        className="hover:text-[var(--error)]"
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
                <input
                  type="text"
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value)}
                  onKeyDown={(e) => handleAddTag(e, "role")}
                  placeholder="Type a role and press Enter..."
                  className="input"
                />
              </div>

              <div className="space-y-2.5">
                <label className="label">Key Technical Skills</label>
                <div className="flex flex-wrap gap-2">
                  {profile.preferred_skills.map((skill, i) => (
                    <span key={`${skill}-${i}`} className="badge gap-1.5">
                      {skill}
                      <button
                        type="button"
                        onClick={() => removeTag("skill", i)}
                        aria-label={`Remove ${skill}`}
                        className="hover:text-[var(--error)]"
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => handleAddTag(e, "skill")}
                  placeholder="Type a skill and press Enter..."
                  className="input"
                />
              </div>
            </div>
          )}

          {activeTab === "notifications" && (
            <div className="card p-6 space-y-4">
              <div className="border-b border-theme-border pb-4">
                <h3 className="text-[15px] font-semibold text-theme-text">Notification Preferences</h3>
                <p className="mt-0.5 text-[12px] text-theme-textSecondary">
                  Choose which alerts you want delivered to your inbox.
                </p>
              </div>

              <label className="flex items-center justify-between gap-4 rounded-lg border border-theme-border bg-theme-bg p-4 cursor-pointer">
                <div>
                  <p className="text-[13px] font-medium text-theme-text">Email alerts</p>
                  <p className="text-[12px] text-theme-textSecondary">
                    Get notified when a high-match analysis finishes.
                  </p>
                </div>
                <input
                  type="checkbox"
                  name="email_alerts"
                  checked={Boolean(profile.email_alerts)}
                  onChange={handleProfileChange}
                  className="h-4 w-4 accent-[#9575CD]"
                />
              </label>

              <label className="flex items-center justify-between gap-4 rounded-lg border border-theme-border bg-theme-bg p-4 cursor-pointer">
                <div>
                  <p className="text-[13px] font-medium text-theme-text">Weekly summary reports</p>
                  <p className="text-[12px] text-theme-textSecondary">
                    Receive a digest of pipeline metrics every Monday.
                  </p>
                </div>
                <input
                  type="checkbox"
                  name="weekly_reports"
                  checked={Boolean(profile.weekly_reports)}
                  onChange={handleProfileChange}
                  className="h-4 w-4 accent-[#9575CD]"
                />
              </label>
            </div>
          )}

          {activeTab === "security" && (
            <div className="space-y-5">
              <div className="card p-6">
                <div className="border-b border-theme-border pb-4 mb-5">
                  <h3 className="text-[15px] font-semibold text-theme-text">Change Password</h3>
                  <p className="mt-0.5 text-[12px] text-theme-textSecondary">
                    Use a strong password with at least 6 characters.
                  </p>
                </div>
                <form onSubmit={handlePasswordChange} className="max-w-md space-y-4">
                  <div>
                    <label className="label">Current Password</label>
                    <input
                      type="password"
                      className="input"
                      required
                      value={passwords.current_password}
                      onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">New Password</label>
                    <input
                      type="password"
                      className="input"
                      required
                      value={passwords.new_password}
                      onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">Confirm New Password</label>
                    <input
                      type="password"
                      className="input"
                      required
                      value={passwords.confirm_password}
                      onChange={(e) => setPasswords({ ...passwords, confirm_password: e.target.value })}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary">
                    <Lock size={14} />
                    Update Password
                  </button>
                </form>
              </div>

              <div className="card border-[var(--error-border)] p-6">
                <h3 className="text-[15px] font-semibold text-[var(--error)]">Danger Zone</h3>
                <p className="mt-1 text-[13px] text-theme-textSecondary">
                  Permanently remove your account and associated workspace settings.
                </p>
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(true)}
                  className="btn btn-danger mt-4"
                >
                  <Trash2 size={14} />
                  Delete Account
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={deleteModalOpen}
        title="Delete account permanently"
        description="This action cannot be undone. Your account credentials and profile preferences will be deleted."
        confirmLabel="Delete Account"
        variant="danger"
        loading={deletingAccount}
        onConfirm={handleDeleteAccount}
        onClose={() => setDeleteModalOpen(false)}
      />
    </div>
  )
}
