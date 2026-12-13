import { AlertCircle, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface ErrorStateProps {
  title: string
  message: string
  onRetry?: () => void
  retryLabel?: string
  isRetrying?: boolean
  className?: string
}

export function ErrorState({
  title,
  message,
  onRetry,
  retryLabel = 'Retry',
  isRetrying = false,
  className,
}: ErrorStateProps) {
  return (
    <Card
      role="alert"
      className={cn('border-destructive/35 bg-destructive/5', className)}
    >
      <CardHeader className="space-y-1.5">
        <div className="flex items-center gap-2 text-destructive">
          <AlertCircle
            aria-hidden="true"
            className="size-4 shrink-0"
            strokeWidth={1.5}
          />
          <CardTitle className="font-sans text-sm font-semibold text-destructive">
            {title}
          </CardTitle>
        </div>
        <CardDescription className="text-sm text-foreground">
          {message}
        </CardDescription>
      </CardHeader>
      {onRetry && (
        <CardFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isRetrying}
            className="min-h-11 gap-1.5 bg-card"
            onClick={onRetry}
          >
            <RotateCw aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
            {isRetrying ? 'Retrying...' : retryLabel}
          </Button>
        </CardFooter>
      )}
    </Card>
  )
}
