import { Bell, Lock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

interface RoundCardProps {
  title: string
  description: string
  stageLabel: string
  className?: string
}

export function RoundCard({
  title,
  description,
  stageLabel,
  className,
}: RoundCardProps) {
  return (
    <Card className={cn('flex flex-col justify-between bg-card', className)}>
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="font-heading text-lg font-medium text-foreground">
            {title}
          </CardTitle>
          <Badge variant="outline" className="shrink-0 gap-1 text-muted-foreground">
            <Lock aria-hidden="true" className="size-3" strokeWidth={1.5} />
            Coming soon
          </Badge>
        </div>
        <CardDescription className="text-sm leading-relaxed">
          {description}
        </CardDescription>
      </CardHeader>

      <CardContent>
        <p className="text-xs text-muted-foreground">{stageLabel}</p>
      </CardContent>

      <CardFooter className="border-t border-border bg-surface-2/40 py-3">
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                aria-disabled="true"
                onClick={(event) => event.preventDefault()}
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'sm' }),
                  'min-h-11 w-full cursor-not-allowed opacity-60',
                )}
              >
                <Bell aria-hidden="true" className="size-4" strokeWidth={1.5} />
                Notify me
              </button>
            }
          />
          <TooltipContent>Voting opens soon</TooltipContent>
        </Tooltip>
      </CardFooter>
    </Card>
  )
}
