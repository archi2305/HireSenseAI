import React, { useEffect } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { AlertTriangle, X } from "lucide-react"

export default function ConfirmModal({
  open,
  title = "Confirm action",
  description = "Are you sure you want to continue? This action cannot be undone.",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  loading = false,
  onConfirm,
  onClose,
}) {
  useEffect(() => {
    if (!open) return
    const handleKey = (e) => {
      if (e.key === "Escape" && !loading) onClose?.()
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [open, loading, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => !loading && onClose?.()}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="relative z-10 w-full max-w-md rounded-xl border border-theme-border bg-theme-surface p-6 shadow-modal"
          >
            <button
              type="button"
              onClick={() => !loading && onClose?.()}
              aria-label="Close modal"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-theme-textSecondary hover:bg-theme-hover hover:text-theme-text transition-colors"
            >
              <X size={16} />
            </button>

            <div className="flex items-start gap-3.5 pr-6">
              <div
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                  variant === "danger"
                    ? "bg-[var(--error-soft)] border-[var(--error-border)] text-[var(--error)]"
                    : "bg-theme-accentSoft border-[var(--accent-border)] text-theme-accentText"
                }`}
              >
                <AlertTriangle size={18} />
              </div>
              <div className="min-w-0">
                <h3
                  id="confirm-modal-title"
                  className="text-[15px] font-semibold text-theme-text"
                >
                  {title}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-theme-textSecondary">
                  {description}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="btn btn-secondary"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={loading}
                className={variant === "danger" ? "btn btn-danger" : "btn btn-primary"}
              >
                {loading ? "Processing..." : confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
