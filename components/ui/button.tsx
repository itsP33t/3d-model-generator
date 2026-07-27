import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "focus-visible:ring-ring/45 focus-visible:border-line-strong aria-invalid:ring-destructive/30 aria-invalid:border-destructive rounded-md border border-transparent bg-clip-padding font-medium focus-visible:ring-[3px] aria-invalid:ring-2 [&_svg:not([class*='size-'])]:size-4 inline-flex items-center justify-center whitespace-nowrap transition-[background-color,box-shadow,color] duration-[120ms] disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none [&_svg]:pointer-events-none shrink-0 [&_svg]:shrink-0 outline-none group/button select-none active:translate-y-[0.5px]",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-control-primary hover:bg-paper-1 active:shadow-control-primary-active",
        outline:
          "border-line bg-ink-2 text-paper-1 shadow-control hover:bg-ink-3 hover:border-line-strong active:shadow-control-active aria-expanded:bg-ink-3",
        secondary:
          "bg-ink-2 text-paper-2 shadow-control hover:bg-ink-3 hover:text-paper-1 active:shadow-control-active aria-expanded:bg-ink-3",
        ghost:
          "text-paper-2 hover:bg-ink-2 hover:text-paper-1 active:translate-y-0 aria-expanded:bg-ink-2 aria-expanded:text-paper-1",
        destructive:
          "border-destructive/30 bg-ink-1 text-destructive shadow-control hover:bg-ink-1 hover:border-destructive/50 focus-visible:ring-destructive/30 active:shadow-control-active",
        link: "text-paper-1 underline-offset-4 hover:underline active:translate-y-0",
      },
      size: {
        default: "h-9 gap-2 px-3.5 text-body-sm has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3 [&_svg:not([class*='size-'])]:size-4",
        xs: "h-6 gap-1 rounded-sm px-2 text-label font-mono uppercase [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 px-3 text-body-sm has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 gap-2 px-5 text-body has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4 [&_svg:not([class*='size-'])]:size-4",
        icon: "size-9 [&_svg:not([class*='size-'])]:size-4",
        "icon-xs": "size-6 rounded-sm [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-lg": "size-10 [&_svg:not([class*='size-'])]:size-4",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
