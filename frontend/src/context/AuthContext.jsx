import React, { createContext, useCallback, useContext, useEffect, useState } from "react"
import api, { extractApiError } from "../services/api"
import { toast } from "react-hot-toast"

const AuthContext = createContext()

function clearAuthStorage() {
  localStorage.removeItem("token")
  localStorage.removeItem("isAuthenticated")
  localStorage.removeItem("user")
  sessionStorage.removeItem("user")
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const checkUser = useCallback(async () => {
    const token = localStorage.getItem("token")
    if (!token) {
      clearAuthStorage()
      setUser(null)
      setLoading(false)
      return false
    }

    try {
      const response = await api.get("/auth/me")
      setUser(response.data)
      localStorage.setItem("isAuthenticated", "true")
      return true
    } catch (error) {
      // Only clear credentials on auth errors; keep token on transient network failures.
      const status = error?.response?.status
      if (status === 401 || status === 403 || !status) {
        if (status === 401 || status === 403) {
          clearAuthStorage()
          setUser(null)
        }
      }
      return false
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    checkUser()
  }, [checkUser])

  useEffect(() => {
    const onExpired = () => {
      clearAuthStorage()
      setUser(null)
      toast.error("Your session has expired. Please sign in again.")
    }
    window.addEventListener("auth:expired", onExpired)
    return () => window.removeEventListener("auth:expired", onExpired)
  }, [])

  const login = async (email, password) => {
    try {
      const response = await api.post("/auth/login", {
        email: email.trim().toLowerCase(),
        password,
      })
      const accessToken = response.data?.access_token
      if (!accessToken) {
        const msg = "Server did not return an authentication token."
        toast.error(msg)
        return { ok: false, error: msg }
      }

      clearAuthStorage()
      localStorage.setItem("token", accessToken)
      localStorage.setItem("isAuthenticated", "true")

      const verified = await checkUser()
      if (!verified) {
        const msg = "Signed in, but could not verify your session. Please try again."
        clearAuthStorage()
        setUser(null)
        toast.error(msg)
        return { ok: false, error: msg }
      }

      toast.success("Signed in successfully.")
      return { ok: true }
    } catch (error) {
      const msg = extractApiError(error, "Invalid email or password.")
      toast.error(msg)
      return { ok: false, error: msg }
    }
  }

  const loginWithToken = async (token) => {
    if (!token) return false
    clearAuthStorage()
    localStorage.setItem("token", token)
    localStorage.setItem("isAuthenticated", "true")
    const ok = await checkUser()
    if (ok) {
      toast.success("Signed in successfully.")
      return true
    }
    clearAuthStorage()
    setUser(null)
    throw new Error("Could not verify social login token.")
  }

  const signup = async (fullname, email, password) => {
    try {
      await api.post("/auth/signup", {
        fullname: fullname.trim(),
        email: email.trim().toLowerCase(),
        password,
      })
      toast.success("Account created. You can now sign in.")
      return { ok: true }
    } catch (error) {
      const msg = extractApiError(error, "Unable to create account.")
      toast.error(msg)
      return { ok: false, error: msg }
    }
  }

  const refreshUser = async () => {
    await checkUser()
  }

  const logout = () => {
    clearAuthStorage()
    setUser(null)
    toast.success("Signed out.")
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout, loginWithToken, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
