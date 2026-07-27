import * as React from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "border-line bg-ink-2 text-paper-1 focus-visible:border-line-strong focus-visible:ring-ring/45 aria-invalid:ring-destructive/30 aria-invalid:border-destructive h-9 rounded-md border px-3 py-1 text-body transition-colors file:h-7 file:text-body-sm file:font-medium focus-visible:ring-[3px] aria-invalid:ring-2 file:text-foreground placeholder:text-paper-3 w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Input }
