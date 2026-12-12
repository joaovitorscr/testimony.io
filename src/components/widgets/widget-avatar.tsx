"use client"

import Image from "next/image"
import { useState } from "react"

import { getInitials } from "@/lib/format"

/** Customer photo for a widget card, falling back to initials. */
export function WidgetAvatar({
  name,
  url,
  unoptimized,
}: {
  name: string
  url: string | null
  unoptimized?: boolean
}) {
  const [failed, setFailed] = useState(false)

  return (
    <div className="tm-avatar" aria-hidden="true">
      {url === null || failed ? (
        getInitials(name, 2)
      ) : (
        <Image
          src={url}
          unoptimized={unoptimized}
          alt=""
          width={32}
          height={32}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  )
}
