import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-pill px-2.5 py-0.5 text-[12px] font-medium leading-[1.4] border transition-colors duration-[120ms]',
  {
    variants: {
      tone: {
        success: 'bg-success/10 text-success border-success/25',
        warning: 'bg-warning/10 text-warning border-warning/25',
        danger: 'bg-danger/10 text-danger border-danger/25',
        info: 'bg-info/10 text-info border-info/25',
        forest: 'bg-forest text-lime border-forest',
        neutral: 'bg-neutral-100 text-graphite border-neutral-200',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  },
)

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />
}

const STATUS_TO_TONE: Record<string, VariantProps<typeof badgeVariants>['tone']> = {
  accepted: 'success',
  passed: 'success',
  complete: 'success',
  completed: 'info',
  active: 'info',
  running: 'info',
  in_progress: 'info',
  live: 'success',
  recorded: 'forest',
  partial: 'warning',
  starting: 'warning',
  skipped: 'warning',
  failed: 'danger',
  blocked: 'danger',
  error: 'danger',
  unavailable: 'danger',
  pending: 'neutral',
  empty: 'neutral',
  archived: 'neutral',
}

export function StatusBadge({
  status,
  prefix,
}: {
  status: string
  prefix?: string
}) {
  const tone = STATUS_TO_TONE[status.toLowerCase()] ?? 'neutral'
  return (
    <Badge tone={tone}>
      {prefix ? `${prefix}: ` : ''}
      <span className="capitalize">{status.replace(/_/g, ' ')}</span>
    </Badge>
  )
}
