import * as React from "react"

// Pola bar Code 128 (values 0..106), setiap digit adalah lebar bar/space secara bergantian.
const CODE128_PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312",
  "132212", "221213", "221312", "231212", "112232", "122132", "122231", "113222",
  "123122", "123221", "223211", "221132", "221231", "213212", "223112", "312131",
  "311222", "321122", "321221", "312212", "322112", "322211", "212123", "212321",
  "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121",
  "313121", "211331", "231131", "213113", "213311", "213131", "311123", "311321",
  "331121", "312113", "312311", "332111", "314111", "221411", "431111", "111224",
  "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114",
  "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112",
  "421211", "212141", "214121", "412121", "111143", "111341", "131141", "114113",
  "114311", "411113", "411311", "113141", "114131", "311141", "411131", "211412",
  "211214", "211232", "2331112",
]

function encodeCode128B(text: string): number[] {
  const safe = text.replace(/[^\x20-\x7E]/g, "") || "0"
  const codes: number[] = [104] // Start Code B
  let checksum = 104

  for (let i = 0; i < safe.length; i++) {
    const val = safe.charCodeAt(i) - 32
    codes.push(val)
    checksum += val * (i + 1)
  }

  codes.push(checksum % 103)
  codes.push(106) // Stop
  return codes
}

export function BarcodeSvg({
  value,
  height = 88,
  className,
}: {
  value: string
  height?: number
  className?: string
}) {
  const { bars, totalWidth } = React.useMemo(() => {
    const codes = encodeCode128B(value)
    const rects: { x: number; w: number }[] = []
    let cursor = 0

    for (const code of codes) {
      const pattern = CODE128_PATTERNS[code]
      if (!pattern) continue
      for (let i = 0; i < pattern.length; i++) {
        const w = Number(pattern[i])
        if (i % 2 === 0) {
          rects.push({ x: cursor, w })
        }
        cursor += w
      }
    }

    return { bars: rects, totalWidth: cursor }
  }, [value])

  return (
    <svg
      viewBox={`0 0 ${totalWidth} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Barcode ${value}`}
      className={className}
    >
      {bars.map((bar, idx) => (
        <rect
          key={idx}
          x={bar.x}
          y={0}
          width={bar.w}
          height={height}
          fill="#0A0A0A"
        />
      ))}
    </svg>
  )
}

interface SaveFilePickerHandle {
  createWritable: () => Promise<{
    write: (data: Blob) => Promise<void>
    close: () => Promise<void>
  }>
}

declare global {
  interface Window {
    showSaveFilePicker?: (options?: {
      suggestedName?: string
      types?: {
        description: string
        accept: Record<string, string[]>
      }[]
    }) => Promise<SaveFilePickerHandle>
  }
}

export async function saveBarcodeAsImage({
  value,
  title,
  subtitle,
}: {
  value: string
  title?: string
  subtitle?: string
}): Promise<"saved" | "downloaded" | "cancelled"> {
  const safeCode = value.trim() || "SKU-00000000"
  const codes = encodeCode128B(safeCode)

  const barUnit = 4
  const quietZone = 10 * barUnit
  const bars: { x: number; w: number }[] = []
  let barTotalWidth = 0

  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code]
    if (!pattern) continue
    for (let i = 0; i < pattern.length; i++) {
      const w = Number(pattern[i]) * barUnit
      if (i % 2 === 0) {
        bars.push({ x: barTotalWidth, w })
      }
      barTotalWidth += w
    }
  }

  const paddingX = 48
  const canvasWidth = Math.max(560, barTotalWidth + quietZone * 2 + paddingX * 2)
  const hasTitle = Boolean(title?.trim())
  const hasSubtitle = Boolean(subtitle?.trim())
  const headerHeight = hasTitle ? (hasSubtitle ? 104 : 74) : 32
  const barcodeHeight = 160
  const footerHeight = 84
  const canvasHeight = headerHeight + barcodeHeight + footerHeight

  const canvas = document.createElement("canvas")
  canvas.width = canvasWidth
  canvas.height = canvasHeight
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas tidak tersedia")

  ctx.fillStyle = "#FFFFFF"
  ctx.fillRect(0, 0, canvasWidth, canvasHeight)

  ctx.textAlign = "center"
  if (hasTitle) {
    ctx.fillStyle = "#0A0A0A"
    ctx.font = "800 28px system-ui, -apple-system, sans-serif"
    ctx.fillText(title!.trim().toUpperCase(), canvasWidth / 2, 54)
  }
  if (hasSubtitle) {
    ctx.fillStyle = "#737373"
    ctx.font = "700 18px system-ui, -apple-system, sans-serif"
    ctx.fillText(subtitle!.trim().toUpperCase(), canvasWidth / 2, 84)
  }

  const barStartX = (canvasWidth - barTotalWidth) / 2
  const barStartY = headerHeight + 8
  ctx.fillStyle = "#0A0A0A"
  for (const bar of bars) {
    ctx.fillRect(barStartX + bar.x, barStartY, bar.w, barcodeHeight)
  }

  ctx.fillStyle = "#171717"
  ctx.font = "700 24px ui-monospace, SFMono-Regular, monospace"
  ctx.fillText(safeCode, canvasWidth / 2, barStartY + barcodeHeight + 48)

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result)
      else reject(new Error("Gagal membuat gambar barcode"))
    }, "image/png")
  })

  const safeTitle = (title?.trim() || "Produk")
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  const safeCodeFile = safeCode
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
  const fileName = `${safeTitle} ${safeCodeFile}.png`

  if (typeof window.showSaveFilePicker === "function") {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: fileName,
        types: [
          {
            description: "Gambar PNG",
            accept: { "image/png": [".png"] },
          },
        ],
      })
      const writable = await handle.createWritable()
      await writable.write(blob)
      await writable.close()
      return "saved"
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "cancelled"
      }
      // Fallback ke unduhan biasa jika picker gagal di WebView
    }
  }

  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
  return "downloaded"
}
