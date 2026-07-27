import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "border-line bg-ink-2 text-paper-1 focus-visible:border-line-strong focus-visible:ring-ring/45 aria-invalid:ring-destructive/30 aria-invalid:border-destructive resize-none rounded-md border px-3 py-2.5 text-body transition-colors focus-visible:ring-[3px] aria-invalid:ring-2 placeholder:text-paper-3 flex field-sizing-content min-h-24 w-full outline-none disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
