import { useEffect, useRef, useState } from "react"
import { Send, MessageSquare, RotateCcw } from "lucide-react"
import { rootApi, extractApiError } from "../services/api"
import { useAnalysis } from "../context/AnalysisContext"

const QUICK_PROMPTS = [
  "What is a competitive ATS score?",
  "Give me Backend Developer keywords",
  "How can I improve my resume bullets?",
  "Which missing skills should I prioritize?",
  "How do I write a strong resume summary?",
]

const initialMessages = [
  {
    id: 1,
    role: "bot",
    text: "Hello! I am your AI Career Assistant. Ask me about estimated ATS compatibility, missing skills, role keywords, bullet point templates, or cover letter structure.",
  },
]

const SOURCE_LABELS = {
  groq: "Groq LLM + RAG",
  groq_rate_limited: "Rate limited",
  rag_local: "Resume context (RAG)",
  local: "Local assistant",
}

export default function Assistant() {
  const { analysisResult, analysisInput } = useAnalysis()
  const [messages, setMessages] = useState(initialMessages)
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, loading])

  const sendMessage = async (customText) => {
    const content = (customText ?? input).trim()
    if (!content || loading) return

    setMessages((prev) => [...prev, { id: Date.now(), role: "user", text: content }])
    setInput("")
    setLoading(true)

    try {
      const history = messages.map((m) => m.text).filter(Boolean).slice(-8)
      const response = await rootApi.post("/chat", {
        message: content,
        history,
        role: analysisInput?.role || analysisResult?.job_role,
        resume_id: analysisResult?.id,
      })
      const data = response.data || {}
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "bot",
          text: data.reply || "Please share more detail so I can give a focused recommendation.",
          source: data.source,
        },
      ])
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "bot",
          text: extractApiError(error, "Could not reach the assistant right now. Please try again."),
          isError: true,
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-4rem)] max-w-[1040px] flex-col gap-4 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between shrink-0">
        <div>
          <p className="page-eyebrow">Intelligence</p>
          <h2 className="page-title mt-1">AI Career Assistant</h2>
          <p className="page-subtitle mt-1">
            Answers grounded strictly in your uploaded resume context without fabricating qualifications.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMessages(initialMessages)}
          className="btn btn-secondary w-fit"
        >
          <RotateCcw size={14} />
          Clear conversation
        </button>
      </div>

      <div className="card flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-theme-border bg-theme-surfaceMuted px-4 py-3">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendMessage(prompt)}
              disabled={loading}
              className="rounded-lg border border-theme-border bg-theme-surface px-2.5 py-1.5 text-[12px] font-medium text-theme-textSecondary hover:border-theme-accent hover:text-theme-text transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto bg-theme-bg p-4 sm:p-6 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {msg.role === "bot" && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-theme-accentSoft text-theme-accentText">
                  <MessageSquare size={15} />
                </div>
              )}
              <div className="max-w-[82%] space-y-1">
                <div
                  className={`rounded-xl px-4 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-theme-accent text-white"
                      : msg.isError
                      ? "border border-[var(--error-border)] bg-[var(--error-soft)] text-[var(--error)]"
                      : "border border-theme-border bg-theme-surface text-theme-text"
                  }`}
                >
                  {msg.text}
                </div>
                {msg.source && SOURCE_LABELS[msg.source] && (
                  <p className="px-1 text-[10px] font-medium text-theme-textMuted">
                    {SOURCE_LABELS[msg.source]}
                  </p>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2.5 text-[12px] text-theme-textSecondary">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-theme-accentSoft text-theme-accentText">
                <MessageSquare size={15} />
              </div>
              Searching your resume context and drafting response...
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            sendMessage()
          }}
          className="flex items-center gap-2.5 border-t border-theme-border bg-theme-surface p-3 sm:p-4"
        >
          <input
            className="input flex-1"
            placeholder="Ask about ATS estimates, keywords, skills, or bullet templates..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button type="submit" disabled={loading || !input.trim()} className="btn btn-primary px-4 py-2.5">
            <Send size={14} />
            Send
          </button>
        </form>
      </div>
    </div>
  )
}
