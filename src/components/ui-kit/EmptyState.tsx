import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description: string
  action?: ReactNode
  className?: string
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-start gap-3 rounded-lg border border-dashed border-border bg-surface-2/60 p-5',
        className,
      )}
    >
      <div className="flex items-center gap-2.5">
        {Icon && (
          <Icon
            aria-hidden="true"
            className="size-4 shrink-0 text-gold-ink"
            strokeWidth={1.5}
          />
        )}
        <p className="text-sm font-medium text-foreground">{title}</p>
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
      {action && <div className="pt-1">{action}</div>}
    </div>
  )
}
