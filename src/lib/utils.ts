import { type ClassValue, clsx } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

const twMerge = extendTailwindMerge<"type-scale">({
  extend: {
    classGroups: {
      "type-scale": [
        { type: ["display", "hero", "title", "lede", "caption", "legal"] },
      ],
    },
    conflictingClassGroups: {
      "type-scale": ["font-size", "font-weight", "leading", "tracking"],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
