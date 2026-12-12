"use client"

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { type KeyboardEvent, useState } from "react"

import { Button } from "@/components/ui/button"

import type { WidgetProps } from "./types"
import { WidgetCard } from "./widget-card"

function Carousel({ testimonials, settings }: WidgetProps) {
  const [index, setIndex] = useState(0)
  const count = testimonials.length
  const current = Math.min(index, count - 1)
  const position = `${current + 1} of ${count}`
  const testimonial = testimonials[current]

  function move(step: number) {
    setIndex((current + step + count) % count)
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault()
      move(event.key === "ArrowLeft" ? -1 : 1)
    }
  }

  return (
    <section aria-label="Testimonials" aria-roledescription="carousel">
      <div className="tm-controls">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Previous testimonial"
          onClick={() => move(-1)}
          onKeyDown={onKeyDown}
        >
          <ChevronLeftIcon aria-hidden="true" size={18} />
        </Button>
        <span aria-hidden="true">{position}</span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Next testimonial"
          onClick={() => move(1)}
          onKeyDown={onKeyDown}
        >
          <ChevronRightIcon aria-hidden="true" size={18} />
        </Button>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <article aria-roledescription="slide" aria-label={position}>
          <WidgetCard
            key={testimonial._id}
            testimonial={testimonial}
            settings={settings}
          />
        </article>
      </div>
    </section>
  )
}

export function WidgetCards({ testimonials, settings }: WidgetProps) {
  if (settings.layout === "carousel" && testimonials.length > 1) {
    return (
      <Carousel
        key={testimonials[0]._id}
        testimonials={testimonials}
        settings={settings}
      />
    )
  }
  return testimonials.map((testimonial) => (
    <WidgetCard
      key={testimonial._id}
      testimonial={testimonial}
      settings={settings}
    />
  ))
}
