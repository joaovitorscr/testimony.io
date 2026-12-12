import { HEX_COLOR } from "@convex/lib/collect"
import Image from "next/image"
import type { CSSProperties, ReactNode } from "react"

import { cn } from "@/lib/utils"

import styles from "./collection-brand.module.css"

function linearChannel(hex: string) {
  const value = Number.parseInt(hex, 16) / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

/** Choose the higher contrast of black and white against the exact accent. */
function accentText(color: string) {
  const luminance =
    0.2126 * linearChannel(color.slice(1, 3)) +
    0.7152 * linearChannel(color.slice(3, 5)) +
    0.0722 * linearChannel(color.slice(5))
  const lightText = 1.05 / (luminance + 0.05) > (luminance + 0.05) / 0.05
  return lightText ? "#fff" : "#000"
}

export function CollectionSurface({
  accentColor,
  preview = false,
  children,
}: {
  accentColor?: string | null
  preview?: boolean
  children?: ReactNode
}) {
  const accent =
    accentColor && HEX_COLOR.test(accentColor) ? accentColor : undefined
  return (
    <div
      className={cn(
        accent && styles.branded,
        preview
          ? "flex flex-col items-start gap-3 rounded-md border bg-card p-5 [overflow-wrap:anywhere]"
          : "w-full max-w-lg"
      )}
      data-preview={preview || undefined}
      style={
        {
          "--collection-accent": accent,
          "--collection-text": accent && accentText(accent),
        } as CSSProperties
      }
    >
      {children}
    </div>
  )
}

export function CollectionBrand({
  name,
  logoUrl,
}: {
  name: string
  logoUrl?: string | null
}) {
  return (
    <p className="flex items-center gap-3 font-mono text-label font-medium tracking-label text-muted-foreground uppercase">
      {logoUrl && (
        <Image
          src={logoUrl}
          unoptimized
          alt=""
          width={40}
          height={40}
          className="h-10 w-auto max-w-28 shrink-0 object-contain object-left"
        />
      )}
      {name}
    </p>
  )
}
