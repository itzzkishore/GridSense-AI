"use client"

import * as React from "react"
import { forwardRef } from "react"
import { cn } from "@/lib/utils"
import { Loader2 } from "lucide-react"

export type NeuButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "terminal"
export type NeuButtonSize = "sm" | "md" | "lg" | "icon"

interface NeuButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: NeuButtonVariant
  size?: NeuButtonSize
  loading?: boolean
}

const sizeClasses: Record<NeuButtonSize, string> = {
  sm: "px-3 py-1.5 text-[9px] uppercase tracking-widest",
  md: "px-4 py-2 text-[10px] uppercase tracking-widest",
  lg: "px-8 py-4 text-[11px] uppercase tracking-[0.3em]",
  icon: "p-3",
}

const variantClasses: Record<NeuButtonVariant, string> = {
  primary: `
    aurora-cta font-black
  `,
  secondary: `
    bg-[rgba(16,31,46,0.78)] text-(--text-primary)
    border border-[rgba(45,212,191,0.16)]
    hover:border-[rgba(52,211,153,0.42)] hover:text-[#22d3ee]
  `,
  ghost: `
    bg-transparent text-(--text-secondary)
    border border-transparent
    hover:text-(--text-primary) hover:border-[rgba(45,212,191,0.16)]
  `,
  danger: `
    bg-[rgba(248,113,113,0.12)] text-(--grid-critical)
    border border-[rgba(248,113,113,0.35)]
    hover:bg-[rgba(248,113,113,0.2)]
  `,
  terminal: `
    bg-[rgba(11,22,33,0.72)] text-[#22d3ee]
    border border-dashed border-[rgba(45,212,191,0.35)]
    hover:border-[rgba(52,211,153,0.5)] hover:bg-[rgba(16,185,129,0.08)]
  `
}

export const NeuButton = forwardRef<HTMLButtonElement, NeuButtonProps>(
  ({ 
    className, 
    variant = "primary", 
    size = "md", 
    loading = false, 
    disabled,
    children, 
    ...props 
  }, ref) => {
    const isDisabled = disabled || loading

    return (
      <button
        ref={ref}
        disabled={isDisabled}
        className={cn(
          "inline-flex items-center justify-center font-black transition-all duration-200",
          "focus:outline-none focus:border-(--accent-primary)",
          "disabled:opacity-35 disabled:cursor-not-allowed disabled:pointer-events-none",
          "rounded-lg",
          sizeClasses[size],
          variantClasses[variant],
          className
        )}
        {...props}
      >
        {loading && (
          <Loader2 className="mr-3 h-3.5 w-3.5 animate-spin" />
        )}
        <span className="relative z-10 flex items-center gap-2">{children}</span>
      </button>
    )
  }
)

NeuButton.displayName = "NeuButton"

export const NeuIconButton = forwardRef<
  HTMLButtonElement,
  Omit<NeuButtonProps, "size"> & { size?: "sm" | "md" | "lg" }
>(({ size = "md", className, ...props }, ref) => {
  const iconSizes = {
    sm: "p-2",
    md: "p-3",
    lg: "p-4",
  }

  return (
    <NeuButton
      ref={ref}
      variant="secondary"
      className={cn(iconSizes[size], className)}
      {...props}
    />
  )
})

NeuIconButton.displayName = "NeuIconButton"
