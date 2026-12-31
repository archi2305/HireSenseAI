import { useEffect, useState } from "react"
import { useAuth } from "../context/AuthContext"
import { Link, useNavigate } from "react-router-dom"
import { Loader2, Mail, Lock, User, AlertCircle } from "lucide-react"
import { toast } from "react-hot-toast"

import AuthLayout from "../components/AuthLayout"
import InputField from "../components/InputField"
import SocialButton from "../components/SocialButton"
import { AUTH_BASE_URL, rootApi } from "../services/api"

const GithubIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
  </svg>
)

function Signup() {
  const { signup } = useAuth()
  const navigate = useNavigate()
  const envOauthEnabled = (import.meta.env.VITE_ENABLE_OAUTH || "true").toLowerCase() !== "false"
  const [githubEnabled, setGithubEnabled] = useState(envOauthEnabled)
  const oauthEnabled = githubEnabled

  useEffect(() => {
    let cancelled = false
    rootApi
      .get("/health", { timeout: 15000 })
      .then((res) => {
        if (cancelled) return
        const d = res.data || {}
        setGithubEnabled(envOauthEnabled && Boolean(d.github_oauth_enabled ?? d.oauth_enabled))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [envOauthEnabled])

  const [formData, setFormData] = useState({
    fullname: "",
    email: "",
    password: "",
    confirmPassword: "",
  })
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState("")
  const [errors, setErrors] = useState({})

  const validate = () => {
    const next = {}
    if (!formData.fullname.trim()) next.fullname = "Full name is required."
    if (!formData.email.trim()) next.email = "Email is required."
    else if (!/\S+@\S+\.\S+/.test(formData.email.trim())) next.email = "Enter a valid email address."
    if (!formData.password) next.password = "Password is required."
    else if (formData.password.length < 6) next.password = "Password must be at least 6 characters."
    if (formData.password !== formData.confirmPassword) {
      next.confirmPassword = "Passwords do not match."
    }
    return next
  }

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    if (errors[e.target.name]) {
      setErrors((prev) => ({ ...prev, [e.target.name]: "" }))
    }
    if (formError) setFormError("")
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError("")
    const next = validate()
    if (Object.keys(next).length > 0) {
      setErrors(next)
      return
    }
    setLoading(true)
    const result = await signup(formData.fullname, formData.email, formData.password)
    setLoading(false)
    if (result?.ok) {
      navigate("/login")
    } else {
      setFormError(result?.error || "Unable to create account.")
    }
  }

  const handleGithubSignup = () => {
    if (!oauthEnabled) {
      toast("Social sign-up is currently disabled. Please create an account with email.")
      return
    }
    window.location.href = `${AUTH_BASE_URL}/auth/github/login`
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start analyzing resumes and tracking ATS scores in minutes."
    >
      <div>
        <SocialButton
          icon={GithubIcon}
          text="Continue with GitHub"
          provider="GitHub"
          onClick={handleGithubSignup}
          disabled={loading || !oauthEnabled}
        />
        {!oauthEnabled && (
          <p className="mt-2 text-center text-[12px] text-theme-textSecondary">
            Social sign-up is currently disabled. Use email below.
          </p>
        )}
      </div>

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-theme-border" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-theme-textSecondary">
          or
        </span>
        <div className="h-px flex-1 bg-theme-border" />
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-[var(--error-border)] bg-[var(--error-soft)] px-3.5 py-2.5 text-[13px] text-[var(--error)]"
        >
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <InputField
          label="Full name"
          type="text"
          name="fullname"
          autoComplete="name"
          placeholder="Jane Doe"
          icon={User}
          value={formData.fullname}
          onChange={handleChange}
          error={errors.fullname}
        />

        <InputField
          label="Email address"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@company.com"
          icon={Mail}
          value={formData.email}
          onChange={handleChange}
          error={errors.email}
        />

        <InputField
          label="Password"
          type="password"
          name="password"
          autoComplete="new-password"
          placeholder="At least 6 characters"
          icon={Lock}
          value={formData.password}
          onChange={handleChange}
          error={errors.password}
        />

        <InputField
          label="Confirm password"
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          icon={Lock}
          value={formData.confirmPassword}
          onChange={handleChange}
          error={errors.confirmPassword}
        />

        <button
          type="submit"
          disabled={loading}
          className="btn btn-primary w-full py-2.5 text-[13px] font-medium"
        >
          {loading ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              Creating account...
            </>
          ) : (
            "Create account"
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-[13px] text-theme-textSecondary">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-theme-accentText hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  )
}

export default Signup
