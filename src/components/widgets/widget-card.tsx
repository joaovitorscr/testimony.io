import { TestimonialVideo } from "@/components/testimonial-video"

import type { WidgetProps, WidgetTestimonial } from "./types"
import { WidgetAvatar } from "./widget-avatar"

export function WidgetCard({
  testimonial,
  settings,
}: {
  testimonial: WidgetTestimonial
  settings: WidgetProps["settings"]
}) {
  const { rating } = testimonial
  const subtitle = [testimonial.customerTitle, testimonial.customerCompany]
    .filter(Boolean)
    .join(", ")

  return (
    <figure>
      {settings.showRating && rating !== undefined && (
        <div className="tm-stars">
          <span style={{ width: `${rating * 20}%` }}>
            {`Rated ${rating} out of 5`}
          </span>
        </div>
      )}
      {testimonial.videoUrl && (
        <TestimonialVideo
          src={testimonial.videoUrl}
          name={testimonial.customerName}
        />
      )}
      <blockquote dir="auto">{testimonial.text}</blockquote>
      <figcaption>
        {settings.showAvatar && (
          <WidgetAvatar
            name={testimonial.customerName}
            url={testimonial.avatarUrl}
            unoptimized={settings.directAvatars}
          />
        )}
        <div className="tm-author">
          <div dir="auto">{testimonial.customerName}</div>
          {subtitle !== "" && <div dir="auto">{subtitle}</div>}
        </div>
      </figcaption>
    </figure>
  )
}
