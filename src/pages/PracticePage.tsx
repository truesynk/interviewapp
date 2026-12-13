import { BookOpen } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EmptyState } from '@/components/ui-kit/EmptyState'
import { PageHeader } from '@/components/ui-kit/PageHeader'
import { PRACTICE_TOPICS, type PracticeTopicSeed } from '@/config/brand'

function TopicGrid({ topics }: { topics: readonly PracticeTopicSeed[] }) {
  if (topics.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No topics in this view"
        description="Topic sets are being prepared for the next update."
      />
    )
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {topics.map((topic) => (
        <Card key={topic.id} className="flex flex-col justify-between bg-card">
          <CardHeader className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-medium text-gold-ink">
                {topic.categoryLabel}
              </p>
              <Badge variant="outline" className="shrink-0">
                Coming in the next update
              </Badge>
            </div>
            <CardTitle className="font-heading text-xl font-medium text-foreground">
              {topic.name}
            </CardTitle>
            <CardDescription className="text-sm leading-relaxed">
              {topic.summary}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-2.5 border-t border-border bg-surface-2/40 pt-4">
            <p className="text-xs text-muted-foreground">
              Practice sets open in the next update.
            </p>
            <div className="space-y-1.5">
              <Skeleton className="h-2.5 w-3/4" />
              <Skeleton className="h-2.5 w-1/2" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export function PracticePage() {
  const quantTopics = PRACTICE_TOPICS.filter((t) => t.category === 'quant')
  const logicalTopics = PRACTICE_TOPICS.filter((t) => t.category === 'logical')
  const verbalTopics = PRACTICE_TOPICS.filter((t) => t.category === 'verbal')

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Aptitude hub"
        title="Practice"
        description="Topic sets grouped by quantitative, logical, and verbal tracks. Question sets and server scoring arrive in the next update."
      />

      <Tabs defaultValue="all" className="space-y-6">
        <TabsList className="h-auto flex-wrap gap-1 bg-surface-2 p-1">
          <TabsTrigger value="all" className="min-h-10 px-4">
            All
          </TabsTrigger>
          <TabsTrigger value="quant" className="min-h-10 px-4">
            Quantitative
          </TabsTrigger>
          <TabsTrigger value="logical" className="min-h-10 px-4">
            Logical
          </TabsTrigger>
          <TabsTrigger value="verbal" className="min-h-10 px-4">
            Verbal
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          <TopicGrid topics={PRACTICE_TOPICS} />
        </TabsContent>
        <TabsContent value="quant">
          <TopicGrid topics={quantTopics} />
        </TabsContent>
        <TabsContent value="logical">
          <TopicGrid topics={logicalTopics} />
        </TabsContent>
        <TabsContent value="verbal">
          <TopicGrid topics={verbalTopics} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
