import axios from "axios"

const readEnv = (key) => {
  if (typeof import.meta !== "undefined" && import.meta?.env?.[key]) {
    return import.meta.env[key]
  }
  if (typeof process !== "undefined" && process?.env?.[key]) {
    return process.env[key]
  }
  return undefined
}

const _rawApiBase = (
  readEnv("VITE_API_URL") ||
  readEnv("NEXT_PUBLIC_API_URL") ||
  ""
)
  .replace(/[\r\n\s]+/g, "")
  .replace(/\/+$/, "")

export const API_BASE_URL =
  _rawApiBase || (import.meta.env.DEV ? "http://localhost:8000" : "")

export const AUTH_BASE_URL = API_BASE_URL

export function extractApiError(error, fallback = "Something went wrong. Please try again.") {
  if (!error) return fallback

  if (error.code === "ECONNABORTED") {
    return "The server took too long to respond. If it is waking up from sleep, please try again in a few seconds."
  }
  if (!error.response) {
    return "Unable to reach the server. Check your connection and try again."
  }

  const data = error.response.data
  const detail = data?.detail

  if (typeof detail === "string" && detail.trim()) {
    return detail
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0]
    if (typeof first === "string") return first
    if (first?.msg) {
      const field = Array.isArray(first.loc) ? first.loc[first.loc.length - 1] : ""
      const cleanMsg = String(first.msg).replace(/^Value error,\s*/i, "")
      return field && field !== "body" ? `${field}: ${cleanMsg}` : cleanMsg
    }
  }
  if (detail && typeof detail === "object" && typeof detail.message === "string") {
    return detail.message
  }
  if (typeof data?.message === "string" && data.message.trim()) {
    return data.message
  }
  if (error.response.status === 401) return "Invalid credentials or expired session."
  if (error.response.status === 403) return "You do not have permission to perform this action."
  if (error.response.status === 404) return "Requested resource was not found."
  if (error.response.status === 503) return "Service configuration is incomplete on the server."
  if (error.response.status >= 500) return "A server error occurred. Please try again shortly."

  return fallback
}

function attachInterceptors(instance) {
  instance.interceptors.request.use(
    (config) => {
      const token = localStorage.getItem("token")
      if (token) {
        config.headers = config.headers || {}
        config.headers.Authorization = `Bearer ${token}`
      }
      return config
    },
    (error) => Promise.reject(error)
  )

  instance.interceptors.response.use(
    (response) => response,
    (error) => {
      const message = extractApiError(error)
      error.userMessage = message

      const url = String(error.config?.url || "")
      const isAuthAttempt =
        url.includes("/auth/login") ||
        url.includes("/auth/signup") ||
        url.includes("/auth/forgot-password") ||
        url.includes("/auth/reset-password")

      if (error.response?.status === 401 && !isAuthAttempt && localStorage.getItem("token")) {
        localStorage.removeItem("token")
        localStorage.removeItem("isAuthenticated")
        localStorage.removeItem("user")
        window.dispatchEvent(new CustomEvent("auth:expired"))
      }
      return Promise.reject(error)
    }
  )

  return instance
}

// 65s timeout accommodates cloud free-tier cold starts (e.g., Render).
const api = attachInterceptors(
  axios.create({
    baseURL: `${API_BASE_URL}/api`,
    timeout: 65000,
    headers: { "Content-Type": "application/json" },
  })
)

export const rootApi = attachInterceptors(
  axios.create({
    baseURL: API_BASE_URL,
    timeout: 65000,
    headers: { "Content-Type": "application/json" },
  })
)

export async function downloadProtectedFile(path, filename = "resume.pdf") {
  const response = await rootApi.get(path, { responseType: "blob" })
  const url = window.URL.createObjectURL(response.data)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

export default api
