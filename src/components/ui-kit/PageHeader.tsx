import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface PageHeaderProps {
  eyebrow?: string
  title: string
  description?: string
  action?: ReactNode
  showGoldRule?: boolean
  className?: string
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
  showGoldRule = true,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        'flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className="min-w-0 space-y-2">
        {eyebrow && <p className="eyebrow-label">{eyebrow}</p>}
        <h1 className="font-heading text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
          {title}
        </h1>
        {showGoldRule && <div aria-hidden="true" className="gold-hairline" />}
        {description && (
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  )
}
