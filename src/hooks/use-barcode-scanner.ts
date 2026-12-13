import * as React from "react"

interface UseBarcodeScannerOptions {
  enabled?: boolean
  minLength?: number
  maxIntervalMs?: number
  onScan: (code: string) => void
}

/**
 * Menangkap input dari perangkat Barcode Scanner (USB/Bluetooth HID keyboard wedge)
 * secara global tanpa harus memfokuskan kolom pencarian.
 */
export function useBarcodeScanner({
  enabled = true,
  minLength = 4,
  maxIntervalMs = 80,
  onScan,
}: UseBarcodeScannerOptions) {
  const bufferRef = React.useRef("")
  const lastKeyTimeRef = React.useRef(0)
  const onScanRef = React.useRef(onScan)

  React.useEffect(() => {
    onScanRef.current = onScan
  }, [onScan])

  React.useEffect(() => {
    if (!enabled) return

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const tagName = target?.tagName?.toLowerCase()
      const isEditable =
        tagName === "input" ||
        tagName === "textarea" ||
        tagName === "select" ||
        Boolean(target?.isContentEditable)

      // Jika fokus sedang berada di elemen input, biarkan input tersebut yang menangani
      if (isEditable) return

      const now = Date.now()
      if (now - lastKeyTimeRef.current > maxIntervalMs) {
        bufferRef.current = ""
      }
      lastKeyTimeRef.current = now

      if (event.key === "Enter") {
        const code = bufferRef.current.trim()
        bufferRef.current = ""
        if (code.length >= minLength) {
          event.preventDefault()
          onScanRef.current(code)
        }
        return
      }

      if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        bufferRef.current += event.key
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [enabled, minLength, maxIntervalMs])
}
