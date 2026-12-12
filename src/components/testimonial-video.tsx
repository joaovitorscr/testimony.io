export function TestimonialVideo({ src, name }: { src: string; name: string }) {
  return (
    // oxlint-disable-next-line jsx-a11y/media-has-caption -- Customer recordings have no timed captions. The written testimonial accompanies the video.
    <video
      aria-label={`Video testimonial from ${name}`}
      controls
      playsInline
      preload="none"
      className="aspect-video w-full rounded-md"
      src={src}
    />
  )
}
