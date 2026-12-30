import React from "react"
import { Briefcase, CheckCircle2, ShieldCheck, BarChart3 } from "lucide-react"
import { Link } from "react-router-dom"

const HIGHLIGHTS = [
  {
    icon: BarChart3,
    title: "Structured ATS scoring",
    text: "Measure keyword alignment, skills coverage, and formatting readiness against real job descriptions.",
  },
  {
    icon: CheckCircle2,
    title: "Actionable skill gap analysis",
    text: "Pinpoint matched and missing skills with targeted recommendations and bullet-point improvements.",
  },
  {
    icon: ShieldCheck,
    title: "Built for recruiting teams",
    text: "Track analysis history, compare revisions, and draft tailored cover letters in one workspace.",
  },
]

export default function AuthLayout({ children, title, subtitle }) {
  return (
    <div className="flex min-h-screen bg-theme-bg text-theme-text">
      {/* Left charcoal brand panel (desktop) */}
      <aside className="hidden lg:flex lg:w-[44%] xl:w-[42%] flex-col justify-between bg-[#24242B] text-[#F4F4F6] p-12 border-r border-[#32323C]">
        <Link to="/login" className="flex items-center gap-2.5 w-fit">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#9575CD] text-white">
            <Briefcase size={18} strokeWidth={2} />
          </div>
          <div>
            <p className="text-[15px] font-semibold tracking-tight text-white leading-tight">
              HireSense AI
            </p>
            <p className="text-[11px] text-[#A1A1AA] leading-tight">
              Recruitment Intelligence
            </p>
          </div>
        </Link>

        <div className="max-w-md space-y-8">
          <div className="space-y-3">
            <h2 className="text-[28px] font-semibold tracking-tight leading-tight text-white">
              Make faster, clearer hiring and resume decisions.
            </h2>
            <p className="text-[14px] leading-relaxed text-[#A1A1AA]">
              A calm, data-driven workspace for ATS evaluation, skill gap reporting, and candidate readiness.
            </p>
          </div>

          <div className="space-y-5">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon
              return (
                <div key={item.title} className="flex items-start gap-3.5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#9575CD]/20 text-[#C5B3E6]">
                    <Icon size={16} />
                  </div>
                  <div>
                    <p className="text-[13px] font-medium text-white">{item.title}</p>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-[#A1A1AA]">
                      {item.text}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <p className="text-[12px] text-[#81818C]">
          © {new Date().getFullYear()} HireSense AI. All rights reserved.
        </p>
      </aside>

      {/* Right form column */}
      <main className="flex flex-1 flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[420px]">
          {/* Mobile brand mark */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-theme-accent text-white">
              <Briefcase size={16} />
            </div>
            <span className="text-[15px] font-semibold text-theme-text">HireSense AI</span>
          </div>

          <div className="card p-7 sm:p-8">
            {(title || subtitle) && (
              <div className="mb-6">
                {title && (
                  <h1 className="text-[22px] font-semibold tracking-tight text-theme-text">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="mt-1.5 text-[13px] text-theme-textSecondary">{subtitle}</p>
                )}
              </div>
            )}
            {children}
          </div>
        </div>
      </main>
    </div>
  )
}
