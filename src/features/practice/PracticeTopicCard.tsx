import { ArrowRight, Clock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { formatDuration, type GeneratorCatalogItem } from './types'

interface PracticeTopicCardProps {
  topic: GeneratorCatalogItem
  onSelect: (topic: GeneratorCatalogItem) => void
}

export function PracticeTopicCard({ topic, onSelect }: PracticeTopicCardProps) {
  const easySec = formatDuration(topic.defaultSeconds.easy)
  const mediumSec = formatDuration(topic.defaultSeconds.medium)
  const hardSec = formatDuration(topic.defaultSeconds.hard)

  return (
    <Card className="flex flex-col justify-between bg-card transition-colors duration-200 hover:border-gold/60">
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-medium text-gold-ink">Quantitative</p>
          <Badge variant="secondary" className="shrink-0">
            Interactive
          </Badge>
        </div>
        <CardTitle className="font-heading text-xl font-medium text-foreground break-words">
          {topic.name}
        </CardTitle>
        <CardDescription className="text-sm leading-relaxed break-words">
          {topic.description}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-3 border-t border-border bg-surface-2/40 pt-4">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
          <Clock aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.5} />
          <span>
            Target pace: {easySec} / {mediumSec} / {hardSec}
          </span>
        </div>
        <Button
          type="button"
          className="min-h-11 w-full justify-between"
          onClick={() => onSelect(topic)}
        >
          <span>Start practice</span>
          <ArrowRight aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.5} />
        </Button>
      </CardContent>
    </Card>
  )
}
