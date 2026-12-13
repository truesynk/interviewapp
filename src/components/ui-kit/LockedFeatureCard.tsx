import type { ReactNode } from 'react'
import { Lock } from 'lucide-react'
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

interface LockedFeatureCardProps {
  question: string
  title: string
  description: string
  unlockLabel: string
  currentCount?: number
  targetCount?: number
  children?: ReactNode
  className?: string
}

export function LockedFeatureCard({
  question,
  title,
  description,
  unlockLabel,
  currentCount = 0,
  targetCount = 10,
  children,
  className,
}: LockedFeatureCardProps) {
  const safeTarget = Math.max(1, targetCount)
  const clamped = Math.min(Math.max(0, currentCount), safeTarget)
  const percent = Math.round((clamped / safeTarget) * 100)

  return (
    <Card className={cn('flex flex-col justify-between bg-card', className)}>
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-gold-ink">{title}</p>
            <CardTitle className="font-heading text-xl font-medium tracking-tight text-foreground">
              {question}
            </CardTitle>
          </div>
          <Badge variant="outline" className="shrink-0 gap-1 text-muted-foreground">
            <Lock aria-hidden="true" className="size-3" strokeWidth={1.5} />
            Locked
          </Badge>
        </div>
        <CardDescription className="text-sm leading-relaxed">
          {description}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {children}

        <div className="space-y-2 rounded-lg border border-border bg-surface-2/50 p-3.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">{unlockLabel}</span>
            <span className="font-medium text-foreground tabular-nums">
              {clamped}/{safeTarget}
            </span>
          </div>
          <Progress
            value={percent}
            aria-label={`${title} unlock progress: ${clamped} of ${safeTarget}`}
          />
        </div>
      </CardContent>
    </Card>
  )
}
