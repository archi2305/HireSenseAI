import { useEffect, useRef, useState } from "react"
import { MessageSquare, Send, X, Maximize2 } from "lucide-react"
import { useLocation, useNavigate } from "react-router-dom"
import { AnimatePresence, motion } from "framer-motion"
import { API_BASE_URL } from "../services/api"
import { useAnalysis } from "../context/AnalysisContext"

const initialMessages = [
  {
    id: 1,
    role: "bot",
    text: "Hello! Ask me about ATS scores, role-specific keywords, bullet point rewrites, or skill gaps.",
  },
]

export default function FloatingChatbot() {
  const { analysisResult, analysisInput } = useAnalysis()
  const location = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState("")
  const [messages, setMessages] = useState(initialMessages)
  const [loading, setLoading] = useState(false)
  const listRef = useRef(null)

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages, open])

  // Hide floating widget on the dedicated assistant page
  if (location.pathname === "/assistant") return null

  const sendMessage = async () => {
    const content = input.trim()
    if (!content || loading) return

    const userMsg = { id: Date.now(), role: "user", text: content }
    setMessages((prev) => [...prev, userMsg])
    setInput("")
    setLoading(true)

    try {
      const history = messages.map((msg) => msg.text).filter(Boolean).slice(-8)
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
      const reply = data?.reply || "I could not generate a response right now. Please try again."
      setMessages((prev) => [...prev, { id: Date.now() + 1, role: "bot", text: reply }])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "bot",
          text: "Unable to reach the assistant right now. Ensure the backend server is running and try again.",
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-40">
      <AnimatePresence mode="wait">
        {!open ? (
          <motion.button
            key="launcher"
            type="button"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.15 }}
            onClick={() => setOpen(true)}
            aria-label="Open AI Career Assistant"
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-theme-accent text-white shadow-elevated hover:bg-theme-accentHover transition-colors"
          >
            <MessageSquare size={20} />
          </motion.button>
        ) : (
          <motion.div
            key="panel"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            className="flex h-[440px] w-[min(360px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-xl border border-theme-border bg-theme-surface shadow-modal"
          >
            <div className="flex items-center justify-between border-b border-theme-border bg-theme-surfaceMuted px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-theme-accentSoft text-theme-accentText">
                  <MessageSquare size={14} />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-theme-text leading-tight">
                    AI Career Assistant
                  </p>
                  <p className="text-[11px] text-theme-textSecondary leading-tight">
                    Resume & ATS guidance
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    navigate("/assistant")
                  }}
                  title="Open full view"
                  aria-label="Open full assistant page"
                  className="rounded-md p-1.5 text-theme-textSecondary hover:bg-theme-hover hover:text-theme-text transition-colors"
                >
                  <Maximize2 size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close assistant"
                  className="rounded-md p-1.5 text-theme-textSecondary hover:bg-theme-hover hover:text-theme-text transition-colors"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            <div
              ref={listRef}
              className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-theme-bg"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-lg px-3 py-2 text-[13px] leading-relaxed whitespace-pre-wrap ${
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
                <p className="text-[12px] text-theme-textSecondary">Thinking...</p>
              )}
            </div>

            <div className="flex items-center gap-2 border-t border-theme-border bg-theme-surface p-3">
              <input
                className="input flex-1"
                placeholder="Ask a career or ATS question..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    sendMessage()
                  }
                }}
              />
              <button
                type="button"
                onClick={sendMessage}
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="btn btn-primary px-3 py-2.5"
              >
                <Send size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
