import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface StatCardProps {
  label: string
  value: string
  note?: string
  className?: string
}

export function StatCard({ label, value, note, className }: StatCardProps) {
  return (
    <Card className={cn('bg-card', className)}>
      <CardHeader className="pb-1">
        <CardTitle className="font-sans text-xs font-medium text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        <p className="font-display text-3xl font-medium tracking-tight text-foreground tabular-nums">
          {value}
        </p>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </CardContent>
    </Card>
  )
}
