import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-md text-[14px] font-semibold leading-[1.2] transition-colors duration-[180ms] disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-forest text-lime hover:bg-evergreen hover:text-paper shadow-card',
        secondary: 'bg-neutral-100 text-forest hover:bg-neutral-200 border border-neutral-200',
        outline: 'bg-paper text-forest border border-neutral-200 hover:bg-neutral-100',
        ghost: 'text-graphite hover:bg-neutral-100 hover:text-forest',
        danger: 'bg-danger text-paper hover:opacity-90',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-9 px-4 text-sm',
        lg: 'h-10 px-5 text-sm',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  )
}
