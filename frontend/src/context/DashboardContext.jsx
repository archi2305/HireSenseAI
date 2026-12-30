import React, { createContext, useContext, useState, useEffect, useCallback } from "react"
import toast from "react-hot-toast"
import { rootApi } from "../services/api"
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
    if (!user) {
      setCandidates([])
      setAnalytics(null)
      return
    }
    setLoading(true)
    try {
      const params = {}
      const combinedSearch = `${searchTerm} ${roleFilter}`.trim()
      if (combinedSearch) params.search = combinedSearch
      if (skillFilter) params.skills = skillFilter
      if (minScoreFilter) params.min_score = minScoreFilter

      const [candidatesRes, overviewRes] = await Promise.all([
        rootApi.get("/candidates", { params }),
        rootApi.get("/analytics/overview"),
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
      await rootApi.delete(`/candidate/${id}`)
      toast.success("Resume removed.")
      fetchDashboardData()
    } catch (err) {
      toast.error(err?.userMessage || "Failed to delete resume.")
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
