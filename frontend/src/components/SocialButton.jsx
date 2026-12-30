import React from "react"

const SocialButton = ({ icon: Icon, provider, text, onClick, disabled, className = "" }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`btn btn-secondary w-full py-2.5 text-[13px] font-medium ${className}`}
    >
      {Icon && <Icon className="h-4 w-4 shrink-0" />}
      <span>{text || `Continue with ${provider}`}</span>
    </button>
  )
}

export default SocialButton
