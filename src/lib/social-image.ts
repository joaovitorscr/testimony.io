export const formats = [
  { name: "Square", width: 1080, height: 1080 },
  { name: "Portrait", width: 1080, height: 1350 },
  { name: "Landscape", width: 1200, height: 630 },
]

type Content = {
  project: string
  text: string
  name: string
  role: string
  logo: HTMLImageElement | null
  avatar: HTMLImageElement | null
  background: string
  serif: string
  sans: string
}

export function inkFor(background: string) {
  const [red, green, blue] = [1, 3, 5].map((index) => {
    const channel = parseInt(background.slice(index, index + 2), 16) / 255
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  })
  return red * 0.2126 + green * 0.7152 + blue * 0.0722 > 0.2
    ? "#26251e"
    : "#fff9f4"
}

/** Preserve paragraph breaks and split oversized words only between graphemes. */
export function wrapText(
  text: string,
  fits: (line: string) => boolean,
  maxLines: number
) {
  const lines: string[] = []
  for (const paragraph of text.split(/\r\n?|\n/u)) {
    let line = ""
    for (const word of paragraph.trim().split(/\s+/u)) {
      const next = line ? `${line} ${word}` : word
      if (fits(next)) {
        line = next
        continue
      }
      if (line) lines.push(line)
      if (lines.length >= maxLines) return null
      line = word
      if (fits(word)) continue
      line = ""
      for (const { segment } of new Intl.Segmenter().segment(word)) {
        if (!fits(line + segment)) {
          if (!line || !fits(segment)) return null
          lines.push(line)
          if (lines.length >= maxLines) return null
          line = ""
        }
        line += segment
      }
    }
    lines.push(line)
    if (lines.length > maxLines) return null
  }
  return lines
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: string,
  width: number,
  height: number,
  largest: number,
  smallest: number
) {
  for (let size = largest; size >= smallest; size -= 4) {
    ctx.font = `${size}px ${font}`
    const lineHeight = size * 1.2
    const lines = wrapText(
      text,
      (line) => ctx.measureText(line).width <= width,
      Math.floor(height / lineHeight)
    )
    if (lines)
      return {
        font: ctx.font,
        lines,
        lineHeight,
        height: lines.length * lineHeight,
      }
  }
  return null
}

function drawText(
  ctx: CanvasRenderingContext2D,
  block: NonNullable<ReturnType<typeof fitText>>,
  x: number,
  y: number
) {
  ctx.font = block.font
  block.lines.forEach((line, index) => {
    ctx.fillText(line, x, y + (index + 0.5) * block.lineHeight)
  })
}

export function drawSocialImage(canvas: HTMLCanvasElement, content: Content) {
  const ctx = canvas.getContext("2d")
  if (!ctx) return "This browser can’t create the image."
  const { width, height } = canvas
  const { project, text, name, role, logo, avatar, background, serif, sans } =
    content
  const margin = height < width ? 56 : 88
  const inner = width - margin * 2
  const photoSize = 84
  const creditWidth = inner - (avatar ? photoSize + 24 : 0)

  ctx.fillStyle = background
  ctx.fillRect(0, 0, width, height)
  ctx.textBaseline = "middle"
  ctx.fillStyle = inkFor(background)
  const brand = fitText(ctx, project, sans, inner, 84, 40, 24)
  const author = fitText(ctx, name, sans, creditWidth, 108, 36, 20)
  const detail = role
    ? fitText(ctx, role, sans, creditWidth, 132, 28, 20)
    : null
  if (!author || (role && !detail) || (!logo && !brand)) {
    return "The full attribution won’t fit. Choose another format or testimonial."
  }

  const creditHeight = author.height + (detail ? detail.height + 6 : 0)
  const footer =
    height - margin - Math.max(creditHeight, avatar ? photoSize : 0)
  const top = margin + (logo ? 80 : (brand?.height ?? 0))
  const room = footer - top - 88
  const quote = fitText(ctx, `“${text}”`, serif, inner, room, 88, 36)
  if (!quote) {
    return "The full quote won’t fit at a readable size. Choose another format or a shorter testimonial."
  }

  if (logo) {
    const scale = Math.min(inner / logo.naturalWidth, 80 / logo.naturalHeight)
    ctx.drawImage(
      logo,
      margin,
      margin,
      logo.naturalWidth * scale,
      logo.naturalHeight * scale
    )
  } else if (brand) {
    drawText(ctx, brand, margin, margin)
  }

  drawText(ctx, quote, margin, top + (room - quote.height) / 2 + 32)
  ctx.globalAlpha = 0.3
  ctx.fillRect(margin, footer - 32, inner, 2)
  ctx.globalAlpha = 1

  const center = (footer + height - margin) / 2
  if (avatar) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(margin + photoSize / 2, center, photoSize / 2, 0, 2 * Math.PI)
    ctx.clip()
    ctx.drawImage(avatar, margin, center - photoSize / 2, photoSize, photoSize)
    ctx.restore()
  }
  const x = width - margin - creditWidth
  const y = center - creditHeight / 2
  drawText(ctx, author, x, y)
  if (detail) drawText(ctx, detail, x, y + author.height + 6)
  return null
}
