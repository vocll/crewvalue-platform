import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Card } from './Card'

interface MetricCardProps {
  label: string
  value: string
  unit?: string
  footnote?: string
  badge?: ReactNode
  accent?: boolean
}

export function MetricCard({
  label,
  value,
  unit,
  footnote,
  badge,
  accent = false,
}: MetricCardProps) {
  return (
    <Card
      className={cn(
        'flex flex-col justify-between gap-3',
        accent && 'bg-forest text-paper border-forest',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            'text-xs font-medium uppercase tracking-wider',
            accent ? 'text-neutral-200' : 'text-neutral-500',
          )}
        >
          {label}
        </span>
        {badge}
      </div>

      <div>
        <div className={cn('type-metric', accent && 'text-lime')}>{value}</div>
        {unit && (
          <div className={cn('text-xs mt-1', accent ? 'text-neutral-200' : 'text-neutral-500')}>
            Unit: {unit}
          </div>
        )}
      </div>

      {footnote && (
        <p
          className={cn(
            'text-xs pt-2 border-t',
            accent ? 'text-neutral-200 border-evergreen/60' : 'text-neutral-500 border-neutral-100',
          )}
        >
          {footnote}
        </p>
      )}
    </Card>
  )
}
