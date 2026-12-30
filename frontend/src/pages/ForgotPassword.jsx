import { useState } from "react"
import { Link } from "react-router-dom"
import { Mail, Loader2, ArrowLeft, CheckCircle2 } from "lucide-react"
import { toast } from "react-hot-toast"
import api from "../services/api"
import AuthLayout from "../components/AuthLayout"
import InputField from "../components/InputField"

function ForgotPassword() {
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!email.trim()) {
      toast.error("Please enter your email address.")
      return
    }

    setLoading(true)
    try {
      const response = await api.post("/auth/forgot-password", { email: email.trim() })
      toast.success(response.data?.message || "Password reset instructions sent.")
      setSubmitted(true)
    } catch (error) {
      toast.error(error.response?.data?.detail || "Unable to send reset instructions.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter the email linked to your account and we will send reset instructions."
    >
      {!submitted ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <InputField
            label="Email address"
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            icon={Mail}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            required
          />

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary w-full py-2.5 text-[13px] font-medium"
          >
            {loading ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Sending...
              </>
            ) : (
              "Send reset link"
            )}
          </button>
        </form>
      ) : (
        <div className="rounded-lg border border-[var(--success-border)] bg-[var(--success-soft)] p-4">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[var(--success)]" />
            <div className="text-[13px] leading-relaxed text-theme-text">
              <p className="font-medium">Reset link generated</p>
              <p className="mt-1 text-theme-textSecondary">
                If an account exists for <span className="font-medium text-theme-text">{email}</span>,
                you will receive instructions to choose a new password.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-theme-textSecondary hover:text-theme-text transition-colors"
        >
          <ArrowLeft size={14} />
          Back to sign in
        </Link>
      </div>
    </AuthLayout>
  )
}

export default ForgotPassword
