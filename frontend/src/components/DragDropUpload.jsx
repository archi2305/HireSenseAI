import { useCallback, useState } from "react"
import { Upload } from "lucide-react"

function DragDropUpload({ onFileSelected }) {
  const [dragging, setDragging] = useState(false)

  const handleDrop = useCallback(
    (event) => {
      event.preventDefault()
      setDragging(false)
      const file = event.dataTransfer.files?.[0]
      if (file && onFileSelected) onFileSelected(file)
    },
    [onFileSelected]
  )

  const handleChange = (event) => {
    const file = event.target.files?.[0]
    if (file && onFileSelected) onFileSelected(file)
  }

  return (
    <div
      onDrop={handleDrop}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
        dragging
          ? "border-theme-accent bg-theme-accentSoft"
          : "border-theme-border bg-theme-bg hover:border-theme-accent"
      }`}
    >
      <Upload className="mb-3 h-7 w-7 text-theme-accent" />
      <p className="text-[13px] font-medium text-theme-text">Drag and drop your resume here</p>
      <p className="mt-1 mb-4 text-[12px] text-theme-textSecondary">
        PDF or DOCX up to 10 MB
      </p>
      <input
        type="file"
        accept=".pdf,.doc,.docx"
        onChange={handleChange}
        className="hidden"
        id="resume-input"
      />
      <label htmlFor="resume-input" className="btn btn-primary cursor-pointer">
        Choose File
      </label>
    </div>
  )
}

export default DragDropUpload
