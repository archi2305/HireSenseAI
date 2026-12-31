import { useEffect, useState } from "react"
import { useAuth } from "../context/AuthContext"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { Loader2, Mail, Lock, AlertCircle } from "lucide-react"
import { toast } from "react-hot-toast"

import AuthLayout from "../components/AuthLayout"
import InputField from "../components/InputField"
import SocialButton from "../components/SocialButton"
import { AUTH_BASE_URL, rootApi } from "../services/api"

const GoogleIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.48-1.73 4.35-5.27 4.35-3.17 0-5.75-2.62-5.75-5.85s2.58-5.85 5.75-5.85c1.8 0 3 .77 3.69 1.43l2.51-2.43C16.72 4.2 14.66 3.3 12.17 3.3 7.2 3.3 3.17 7.36 3.17 12.35s4.03 9.05 9 9.05c5.2 0 8.64-3.65 8.64-8.8 0-.6-.07-1.05-.16-1.5z" />
  </svg>
)

const GithubIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
  </svg>
)

function Login() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const envOauthEnabled = (import.meta.env.VITE_ENABLE_OAUTH || "true").toLowerCase() !== "false"
  const [oauthStatus, setOauthStatus] = useState({
    checked: false,
    google: envOauthEnabled,
    github: envOauthEnabled,
  })
  const oauthEnabled = oauthStatus.google || oauthStatus.github

  const [formData, setFormData] = useState({ email: "", password: "" })
  const [loading, setLoading] = useState(false)
  const [slowHint, setSlowHint] = useState(false)
  const [formError, setFormError] = useState("")
  const [errors, setErrors] = useState({})

  useEffect(() => {
    let cancelled = false
    rootApi
      .get("/health", { timeout: 15000 })
      .then((res) => {
        if (cancelled) return
        const d = res.data || {}
        const anyEnabled = Boolean(d.oauth_enabled)
        setOauthStatus({
          checked: true,
          google: envOauthEnabled && (d.google_oauth_enabled ?? anyEnabled),
          github: envOauthEnabled && (d.github_oauth_enabled ?? anyEnabled),
        })
      })
      .catch(() => {
        // Ignore transient health check failure (e.g. cold start); backend still redirects cleanly on click.
      })
    return () => {
      cancelled = true
    }
  }, [envOauthEnabled])

  useEffect(() => {
    if (user) navigate("/dashboard", { replace: true })
  }, [user, navigate])

  useEffect(() => {
    const error = searchParams.get("error")
    const provider = searchParams.get("provider")
    if (!error) return

    const messages = {
      provider_not_configured: `${provider ? provider[0].toUpperCase() + provider.slice(1) : "Social"} sign-in is not configured on the server.`,
      provider_not_supported: "The selected social provider is not supported.",
      oauth_redirect_failed: "Unable to start social sign-in.",
      oauth_failed: "Social sign-in failed. Please try again.",
      oauth_disabled: "Social sign-in is currently disabled. Please sign in with email and password.",
      missing_email: "No email address was returned by the provider.",
      google_disabled: "Google sign-in is currently disabled on the server. Please use email and password.",
      google_not_configured: "Google sign-in is not configured on the server. Please use email and password.",
      github_disabled: "GitHub sign-in is currently disabled on the server. Please use email and password.",
      github_not_configured: "GitHub sign-in is not configured on the server. Please use email and password.",
    }
    if (messages[error]) {
      setFormError(messages[error])
      toast.error(messages[error])
    }
  }, [searchParams])

  const validate = () => {
    const next = {}
    if (!formData.email.trim()) next.email = "Email is required."
    else if (!/\S+@\S+\.\S+/.test(formData.email.trim())) next.email = "Enter a valid email address."
    if (!formData.password) next.password = "Password is required."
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
    setSlowHint(false)
    const timer = setTimeout(() => setSlowHint(true), 4000)

    const result = await login(formData.email, formData.password)

    clearTimeout(timer)
    setSlowHint(false)
    setLoading(false)

    if (result?.ok) {
      navigate("/dashboard", { replace: true })
    } else {
      setFormError(result?.error || "Sign-in failed. Please check your email and password.")
    }
  }

  const handleSocialLogin = (provider) => {
    const allowed = provider === "google" ? oauthStatus.google : oauthStatus.github
    if (!allowed) {
      const label = provider === "google" ? "Google" : "GitHub"
      const msg = `${label} sign-in is currently disabled on the server. Please use email and password.`
      setFormError(msg)
      toast(msg)
      return
    }
    window.location.href = `${AUTH_BASE_URL}/auth/${provider}/login`
  }

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Enter your credentials to access your HireSense AI workspace."
    >
      <div className="space-y-2.5">
        <SocialButton
          icon={GoogleIcon}
          text="Continue with Google"
          provider="Google"
          onClick={() => handleSocialLogin("google")}
          disabled={loading || !oauthStatus.google}
        />
        <SocialButton
          icon={GithubIcon}
          text="Continue with GitHub"
          provider="GitHub"
          onClick={() => handleSocialLogin("github")}
          disabled={loading || !oauthStatus.github}
        />
        {!oauthEnabled && (
          <p className="text-center text-[12px] text-theme-textSecondary">
            Social sign-in is currently disabled. Use email and password below.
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
          autoComplete="current-password"
          placeholder="Enter your password"
          icon={Lock}
          value={formData.password}
          onChange={handleChange}
          error={errors.password}
        />

        <div className="flex items-center justify-between pt-0.5">
          <label className="flex items-center gap-2 text-[12px] text-theme-textSecondary cursor-pointer">
            <input
              type="checkbox"
              className="h-3.5 w-3.5 rounded border-theme-border accent-[#9575CD]"
            />
            Remember me
          </label>
          <Link
            to="/forgot-password"
            className="text-[12px] font-medium text-theme-accentText hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn btn-primary w-full py-2.5 text-[13px] font-medium"
        >
          {loading ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              Signing in...
            </>
          ) : (
            "Sign in"
          )}
        </button>

        {slowHint && loading && (
          <p className="text-center text-[12px] text-theme-textSecondary">
            Waking up the backend server — this can take up to 30–60 seconds on a cold start.
          </p>
        )}
      </form>

      <p className="mt-6 text-center text-[13px] text-theme-textSecondary">
        Don&apos;t have an account?{" "}
        <Link to="/signup" className="font-medium text-theme-accentText hover:underline">
          Create account
        </Link>
      </p>
    </AuthLayout>
  )
}

export default Login
