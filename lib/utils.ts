import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/**
 * The design system defines its own font sizes as `--text-*` theme keys in
 * globals.css (`text-body`, `text-label`, `text-display-lg`, …). tailwind-merge
 * only recognises Tailwind's built-in size names, so it classified ours as
 * *colour* utilities and dropped whatever real colour class sat beside them.
 *
 * That silently stripped `text-primary-foreground` from every Button — leaving
 * the primary's near-white label on its near-white fill, i.e. invisible.
 * Registering the custom sizes fixes it for every consumer of `cn()`.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        { text: ["display-xl", "display-lg", "display-md", "body", "body-sm", "label"] },
      ],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function base64ToBlobUrl(base64: string, mimeType: string): string {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
  return URL.createObjectURL(new Blob([bytes], { type: mimeType }))
}
