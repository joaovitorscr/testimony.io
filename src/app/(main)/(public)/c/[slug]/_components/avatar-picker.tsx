"use client"

import { Camera, UserIcon } from "lucide-react"
import { type ChangeEvent, useRef, useState } from "react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  ImageCrop,
  ImageCropApply,
  ImageCropContent,
} from "@/components/ui/image-crop"

/** Optional profile picture: pick a file, crop it to a circle, keep a data URL. */
export function AvatarPicker({
  value,
  onChange,
}: {
  value: string
  onChange: (dataUrl: string) => void
}) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [cropKey, setCropKey] = useState(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.item(0) ?? null
    if (file !== null) {
      setSelectedFile(file)
      event.target.value = ""
    }
  }

  const closeDialog = () => {
    setSelectedFile(null)
  }

  return (
    <Field>
      <div className="flex flex-wrap items-center gap-3">
        <Avatar bordered className="size-10">
          <AvatarImage src={value || undefined} alt="Your picture" />
          <AvatarFallback variant="muted">
            <UserIcon className="size-4 text-muted-foreground" />
          </AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-[1_1_8rem] flex-col">
          <FieldLabel htmlFor="avatar" className="flex-wrap">
            Picture{" "}
            <span className="font-normal text-muted-foreground">
              (optional)
            </span>
          </FieldLabel>
          <p className="text-xs text-muted-foreground">
            Shown next to your words.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
        >
          <Camera data-icon="inline-start" />
          {value === "" ? "Upload" : "Change"}
        </Button>
      </div>

      <input
        ref={fileInputRef}
        id="avatar"
        type="file"
        accept="image/jpeg, image/png, image/gif, image/webp"
        onChange={handleFileChange}
        className="hidden"
      />

      <Dialog
        open={selectedFile !== null}
        onOpenChange={(open) => {
          if (!open) {
            closeDialog()
          }
        }}
      >
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Crop your profile picture</DialogTitle>
            <DialogDescription>
              Adjust the crop area and click apply when you&apos;re done.
            </DialogDescription>
          </DialogHeader>

          {selectedFile !== null && (
            <ImageCrop
              key={cropKey}
              aspect={1}
              circularCrop
              file={selectedFile}
              maxImageSize={2 * 1024 * 1024}
              onCrop={(dataUrl) => {
                onChange(dataUrl)
                closeDialog()
              }}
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
                <Button
                  onClick={closeDialog}
                  size="sm"
                  type="button"
                  variant="secondary"
                >
                  Cancel
                </Button>
                <ImageCropApply asChild>
                  <Button size="sm">Apply</Button>
                </ImageCropApply>
              </div>
            </ImageCrop>
          )}
        </DialogContent>
      </Dialog>
    </Field>
  )
}
