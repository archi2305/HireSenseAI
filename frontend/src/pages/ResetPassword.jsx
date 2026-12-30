import { useState, useEffect } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { Lock, Loader2, ArrowLeft } from "lucide-react"
import { toast } from "react-hot-toast"
import api from "../services/api"
import AuthLayout from "../components/AuthLayout"
import InputField from "../components/InputField"

function ResetPassword() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get("token")

  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    if (!token) {
      toast.error("Invalid or missing reset token.", { id: "invalid_token" })
      navigate("/login")
    }
  }, [token, navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters.")
      return
    }
    if (password !== confirmPassword) {
      toast.error("Passwords do not match.")
      return
    }

    setLoading(true)
    try {
      const response = await api.post("/auth/reset-password", { token, new_password: password })
      toast.success(response.data?.message || "Password updated successfully.")
      navigate("/login")
    } catch (error) {
      toast.error(error.response?.data?.detail || "This reset link is invalid or has expired.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password to secure your account."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <InputField
          label="New password"
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          icon={Lock}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 6 characters"
          required
        />

        <InputField
          label="Confirm new password"
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          icon={Lock}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Re-enter your password"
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
              Updating...
            </>
          ) : (
            "Update password"
          )}
        </button>
      </form>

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

export default ResetPassword
