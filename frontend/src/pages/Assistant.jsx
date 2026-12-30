import { useEffect, useRef, useState } from "react"
import { Send, MessageSquare, RotateCcw } from "lucide-react"
import { API_BASE_URL } from "../services/api"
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
    text: "Hello! I am your AI Career Assistant. Ask me about ATS readiness, missing skills, role keywords, bullet point rewrites, or cover letter structure.",
  },
]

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
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: content,
          history,
          role: analysisInput?.role || analysisResult?.job_role,
          resume_id: analysisResult?.id,
        }),
      })
      if (!response.ok) throw new Error("Request failed")
      const data = await response.json()
      const reply = data?.reply || "Please share more detail so I can give a focused recommendation."
      setMessages((prev) => [...prev, { id: Date.now() + 1, role: "bot", text: reply }])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "bot",
          text: "Could not reach the assistant backend. Please make sure the server is running and try again.",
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
            Interactive guidance for resume positioning, keyword optimization, and interview prep.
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
        {/* Suggested prompts */}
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

        {/* Message stream */}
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
              <div
                className={`max-w-[82%] rounded-xl px-4 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "bg-theme-accent text-white"
                    : "border border-theme-border bg-theme-surface text-theme-text"
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2.5 text-[12px] text-theme-textSecondary">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-theme-accentSoft text-theme-accentText">
                <MessageSquare size={15} />
              </div>
              Drafting response...
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            sendMessage()
          }}
          className="flex items-center gap-2.5 border-t border-theme-border bg-theme-surface p-3 sm:p-4"
        >
          <input
            className="input flex-1"
            placeholder="Ask about ATS scores, keywords, skills, or bullet rewrites..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="btn btn-primary px-4 py-2.5"
          >
            <Send size={14} />
            Send
          </button>
        </form>
      </div>
    </div>
  )
}
