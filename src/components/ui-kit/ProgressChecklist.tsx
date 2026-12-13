import { Link } from 'react-router'
import { ArrowRight, CheckCircle2, Circle, Clock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'

export interface ChecklistItem {
  id: string
  title: string
  description: string
  status: 'done' | 'todo' | 'soon'
  actionLabel?: string
  actionTo?: string
  soonLabel?: string
}

interface ProgressChecklistProps {
  title?: string
  description?: string
  items: readonly ChecklistItem[]
  className?: string
}

export function ProgressChecklist({
  title = 'Getting started',
  description = 'Complete your profile so readiness tracks stay relevant.',
  items,
  className,
}: ProgressChecklistProps) {
  const completedCount = items.filter((item) => item.status === 'done').length
  const totalCount = items.length
  const percent =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  return (
    <Card className={cn('bg-card', className)}>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="font-heading text-xl font-medium text-foreground">
              {title}
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {completedCount} of {totalCount} complete
          </span>
        </div>
        <Progress
          value={percent}
          aria-label={`Getting started progress: ${completedCount} of ${totalCount} complete`}
        />
      </CardHeader>

      <CardContent>
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                {item.status === 'done' ? (
                  <CheckCircle2
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-success"
                    strokeWidth={1.5}
                  />
                ) : item.status === 'soon' ? (
                  <Clock
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    strokeWidth={1.5}
                  />
                ) : (
                  <Circle
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-gold-ink"
                    strokeWidth={1.5}
                  />
                )}
                <div className="min-w-0 space-y-0.5">
                  <p
                    className={cn(
                      'text-sm font-medium',
                      item.status === 'done'
                        ? 'text-muted-foreground line-through'
                        : 'text-foreground',
                    )}
                  >
                    {item.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </div>

              {item.status === 'todo' && item.actionTo && item.actionLabel && (
                <Link
                  to={item.actionTo}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1 self-start rounded-md px-2.5 text-xs font-medium text-primary hover:bg-surface-2 sm:self-center"
                >
                  <span>{item.actionLabel}</span>
                  <ArrowRight
                    aria-hidden="true"
                    className="size-3.5"
                    strokeWidth={1.5}
                  />
                </Link>
              )}

              {item.status === 'soon' && (
                <Badge variant="outline" className="self-start sm:self-center">
                  {item.soonLabel ?? 'Opens soon'}
                </Badge>
              )}

              {item.status === 'done' && (
                <span className="text-xs font-medium text-success">Done</span>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
