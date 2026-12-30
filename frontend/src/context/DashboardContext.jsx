import React, { createContext, useContext, useState, useEffect, useCallback } from "react"
import axios from "axios"
import toast from "react-hot-toast"
import { API_BASE_URL } from "../services/api"
import { useAuth } from "./AuthContext"

const DashboardContext = createContext()

export function DashboardProvider({ children }) {
  const { user } = useAuth()
  const [candidates, setCandidates] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [updateCounter, setUpdateCounter] = useState(0)

  const [searchTerm, setSearchTerm] = useState("")
  const [skillFilter, setSkillFilter] = useState("")
  const [minScoreFilter, setMinScoreFilter] = useState("")
  const [roleFilter, setRoleFilter] = useState("")

  const [loading, setLoading] = useState(false)

  const fetchDashboardData = useCallback(async () => {
    if (!user) return
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (searchTerm || roleFilter) {
        params.append("search", `${searchTerm} ${roleFilter}`.trim())
      }
      if (skillFilter) params.append("skills", skillFilter)
      if (minScoreFilter) params.append("min_score", minScoreFilter)

      const [candidatesRes, overviewRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/candidates?${params.toString()}`),
        axios.get(`${API_BASE_URL}/analytics/overview`),
      ])

      setCandidates(Array.isArray(candidatesRes.data) ? candidatesRes.data : [])
      setAnalytics(overviewRes.data || null)
      setUpdateCounter((prev) => prev + 1)
    } catch (err) {
      console.error("Failed to load dashboard data", err)
    } finally {
      setLoading(false)
    }
  }, [user, searchTerm, skillFilter, minScoreFilter, roleFilter])

  useEffect(() => {
    if (!user) return
    const delayDebounce = setTimeout(() => {
      fetchDashboardData()
    }, 250)
    return () => clearTimeout(delayDebounce)
  }, [user, fetchDashboardData])

  const removeCandidate = async (id) => {
    try {
      await axios.delete(`${API_BASE_URL}/candidate/${id}`)
      toast.success("Candidate removed.")
      fetchDashboardData()
    } catch {
      toast.error("Failed to delete candidate.")
    }
  }

  return (
    <DashboardContext.Provider
      value={{
        candidates,
        analytics,
        updateCounter,
        loading,
        searchTerm,
        setSearchTerm,
        skillFilter,
        setSkillFilter,
        minScoreFilter,
        setMinScoreFilter,
        roleFilter,
        setRoleFilter,
        fetchDashboardData,
        removeCandidate,
      }}
    >
      {children}
    </DashboardContext.Provider>
  )
}

export const useDashboard = () => useContext(DashboardContext)
