import React from "react"
import { AlertTriangle, RotateCcw } from "lucide-react"

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error) {
    console.error("Application error captured by ErrorBoundary", error)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-theme-bg p-6">
          <div className="card max-w-md w-full p-8 text-center">
            <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--error-soft)] text-[var(--error)]">
              <AlertTriangle size={20} />
            </div>
            <h1 className="text-[18px] font-semibold text-theme-text">Something went wrong</h1>
            <p className="mt-2 text-[13px] text-theme-textSecondary">
              An unexpected error interrupted this page. Try reloading to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn btn-primary mt-6"
            >
              <RotateCcw size={14} />
              Reload page
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default ErrorBoundary
