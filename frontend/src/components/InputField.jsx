import React, { useState } from "react"
import { Eye, EyeOff, AlertCircle, CheckCircle2 } from "lucide-react"

const InputField = ({
  label,
  type = "text",
  name,
  id,
  value,
  onChange,
  icon: Icon,
  error,
  success,
  disabled,
  placeholder,
  required,
  autoComplete,
  className = "",
}) => {
  const [showPassword, setShowPassword] = useState(false)
  const isPassword = type === "password"
  const inputType = isPassword && showPassword ? "text" : type
  const fieldId = id || name

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={fieldId} className="block text-[12px] font-medium text-theme-text">
          {label}
          {required && <span className="ml-0.5 text-[var(--error)]">*</span>}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon
            size={15}
            className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${
              error ? "text-[var(--error)]" : "text-theme-textSecondary"
            }`}
          />
        )}
        <input
          id={fieldId}
          name={name}
          type={inputType}
          value={value}
          onChange={onChange}
          disabled={disabled}
          required={required}
          autoComplete={autoComplete}
          placeholder={placeholder}
          className={`input ${Icon ? "pl-9" : ""} ${isPassword || error || success ? "pr-9" : ""} ${
            error ? "border-[var(--error)] focus:border-[var(--error)] focus:shadow-[0_0_0_3px_var(--error-soft)]" : ""
          } ${className}`}
        />
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
          {success && !error && !isPassword && (
            <CheckCircle2 size={15} className="text-[var(--success)]" />
          )}
          {error && !isPassword && (
            <AlertCircle size={15} className="text-[var(--error)]" />
          )}
          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="rounded p-1 text-theme-textSecondary hover:text-theme-text transition-colors"
              tabIndex={-1}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          )}
        </div>
      </div>
      {error && (
        <p className="text-[12px] text-[var(--error)]" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

export default InputField
