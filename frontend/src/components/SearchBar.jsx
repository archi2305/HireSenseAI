import { Search } from "lucide-react"

function SearchBar({ value, onChange, placeholder = "Search analyses, roles, or skills..." }) {
  return (
    <div className="relative w-full max-w-xl">
      <Search
        size={15}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-theme-textSecondary"
      />
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        className="input pl-9"
      />
    </div>
  )
}

export default SearchBar
