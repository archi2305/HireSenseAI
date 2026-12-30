import { useEffect } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { Loader2 } from "lucide-react"
import { toast } from "react-hot-toast"
import AuthLayout from "../components/AuthLayout"

function OAuthSuccess() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { loginWithToken } = useAuth()

  useEffect(() => {
    const token = searchParams.get("token")
    if (token) {
      loginWithToken(token)
        .then(() => {
          navigate("/dashboard")
        })
        .catch((error) => {
          toast.error(error?.userMessage || "Sign-in failed.")
          navigate("/login")
        })
    } else {
      toast.error("Sign-in failed.")
      navigate("/login")
    }
  }, [searchParams, loginWithToken, navigate])

  return (
    <AuthLayout>
      <div className="flex flex-col items-center py-6 text-center">
        <Loader2 size={28} className="animate-spin text-theme-accent mb-4" />
        <h2 className="text-[18px] font-semibold text-theme-text">Completing sign-in</h2>
        <p className="mt-1.5 text-[13px] text-theme-textSecondary">
          Please wait while we redirect you to your workspace.
        </p>
      </div>
    </AuthLayout>
  )
}

export default OAuthSuccess
