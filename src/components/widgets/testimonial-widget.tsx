"use client"

import type { CSSProperties } from "react"

import type { WidgetSettings, WidgetTestimonial } from "./types"

import "./testimonial-widget.css"
import { WidgetCard } from "./widget-card"

const HEX = /^#[\da-f]{6}$/iu

/** The embeddable list or grid of testimonial cards. */
export function TestimonialWidget({
  testimonials,
  settings,
}: {
  testimonials: WidgetTestimonial[]
  settings: WidgetSettings
}) {
  const accent = HEX.test(settings.accentColor)
    ? settings.accentColor
    : "#626778"
  return (
    <div
      className="tm-root"
      style={{ "--tm-accent": accent } as CSSProperties}
      data-theme={settings.theme}
      data-layout={settings.layout}
    >
      {testimonials.map((testimonial) => (
        <WidgetCard
          key={testimonial._id}
          testimonial={testimonial}
          settings={settings}
        />
      ))}
    </div>
  )
}
