import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  ImageCrop,
  ImageCropApply,
  ImageCropContent,
} from "@/components/ui/image-crop"

export default function AvatarCrop({
  file,
  onCrop,
  onCancel,
}: {
  file: File
  onCrop: (dataUrl: string) => void
  onCancel: () => void
}) {
  const [cropKey, setCropKey] = useState(0)
  return (
    <ImageCrop
      key={cropKey}
      aspect={1}
      circularCrop
      file={file}
      maxImageSize={2 * 1024 * 1024}
      onCrop={onCrop}
    >
      <div className="flex justify-center py-4">
        <ImageCropContent className="[&_img]:max-h-[min(40dvh,277px)] [&_img]:w-auto [&_img]:object-contain" />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setCropKey((key) => key + 1)}
        >
          Reset
        </Button>
        <Button onClick={onCancel} size="sm" type="button" variant="secondary">
          Cancel
        </Button>
        <ImageCropApply asChild>
          <Button size="sm">Apply</Button>
        </ImageCropApply>
      </div>
    </ImageCrop>
  )
}
