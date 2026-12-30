import api, { rootApi, extractApiError } from "./api"

export async function analyzeResume({ file, role, jobDescription }) {
  const formData = new FormData()
  formData.append("file", file)
  formData.append("role", role)
  formData.append("job_description", jobDescription || "")

  try {
    const response = await api.post("/analyze", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    })
    return { ...response.data, isMock: false }
  } catch (error) {
    throw new Error(extractApiError(error, "Resume analysis failed. Please try again."))
  }
}

export async function fetchAnalysesHistory(params = {}) {
  try {
    const response = await rootApi.get("/analyses", { params })
    return Array.isArray(response.data) ? response.data : []
  } catch (error) {
    throw new Error(extractApiError(error, "Unable to load analysis history."))
  }
}

export async function fetchAnalysisById(id) {
  try {
    const response = await rootApi.get(`/analyses/${id}`)
    return response.data
  } catch (error) {
    if (error.response?.status === 404) return null
    throw new Error(extractApiError(error, "Unable to load analysis report."))
  }
}

export async function renameAnalysis(id, resumeName) {
  try {
    const response = await rootApi.patch(`/analyses/${id}`, { resume_name: resumeName })
    return response.data
  } catch (error) {
    throw new Error(extractApiError(error, "Unable to rename resume."))
  }
}

export async function deleteAnalysis(id) {
  try {
    const response = await rootApi.delete(`/candidate/${id}`)
    return response.data
  } catch (error) {
    throw new Error(extractApiError(error, "Unable to delete resume."))
  }
}

export async function improveBullet({ bullet, context }) {
  try {
    const response = await api.post("/improve-bullet", { bullet, context })
    return response.data
  } catch (error) {
    throw new Error(extractApiError(error, "Unable to improve bullet point."))
  }
}

export async function generateCoverLetter({
  resumeId,
  role,
  jobDescription,
  matchedSkills,
  highlights,
  tone,
  paragraphs,
}) {
  try {
    const response = await api.post("/generate-cover-letter", {
      resume_id: resumeId || undefined,
      role,
      job_description: jobDescription,
      matched_skills: matchedSkills || [],
      highlights: highlights || [],
      tone: tone || "formal",
      paragraphs: paragraphs || 4,
    })
    return response.data
  } catch (error) {
    throw new Error(extractApiError(error, "Unable to generate cover letter."))
  }
}

export async function recalculateScore({ analysisId, role, jobDescription }) {
  try {
    const response = await api.post("/recalculate-score", {
      analysis_id: analysisId,
      role,
      job_description: jobDescription || "",
    })
    return response.data
  } catch (error) {
    throw new Error(extractApiError(error, "Unable to recalculate score."))
  }
}

export async function generateInterviewQuestions({ analysisId, role, resumeText }) {
  try {
    const response = await api.post("/interview-questions", {
      analysis_id: analysisId,
      role,
      resume_text: resumeText || "",
    })
    return response.data
  } catch (error) {
    throw new Error(extractApiError(error, "Unable to generate interview questions."))
  }
}

export async function runAtsFormatCheck({ analysisId, role }) {
  try {
    const response = await api.post("/ats-format-check", {
      analysis_id: analysisId,
      role: role || "",
    })
    return response.data
  } catch (error) {
    throw new Error(extractApiError(error, "Unable to run ATS format check."))
  }
}

export async function improveResumeOneClick({ analysisId, role }) {
  try {
    const response = await api.post("/improve-resume", {
      analysis_id: analysisId,
      role: role || "",
    })
    return response.data
  } catch (error) {
    throw new Error(extractApiError(error, "Unable to generate bullet rewrites."))
  }
}
