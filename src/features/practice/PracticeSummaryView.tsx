import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Clock,
  MinusCircle,
  RotateCw,
  XCircle,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { PageHeader } from '@/components/ui-kit/PageHeader'
import { cn } from '@/lib/utils'
import { MistakeTagChip } from './MistakeTagChip'
import {
  DIFFICULTY_LABELS,
  MISTAKE_TAGS,
  formatDuration,
  formatTopicSlugFallback,
  type FinishSessionResponse,
  type SummaryItem,
} from './types'

interface PracticeSummaryViewProps {
  summary: FinishSessionResponse
  topicLabel?: string | null
  onPracticeAgain: () => void
  onBackToTopics: () => void
}

function getItemStatusMeta(item: SummaryItem): {
  label: string
  tone: 'correct' | 'wrong' | 'skipped' | 'unanswered'
} {
  if (item.status === 'answered' && item.isCorrect === true) {
    return { label: 'Correct', tone: 'correct' }
  }
  if (item.status === 'answered' && item.isCorrect === false) {
    return { label: 'Incorrect', tone: 'wrong' }
  }
  if (item.status === 'skipped') {
    return { label: 'Skipped', tone: 'skipped' }
  }
  return { label: 'Unanswered', tone: 'unanswered' }
}

export function PracticeSummaryView({
  summary,
  topicLabel,
  onPracticeAgain,
  onBackToTopics,
}: PracticeSummaryViewProps) {
  const displayTopic =
    topicLabel || formatTopicSlugFallback(summary.topicSlug)
  const timedItemsCount = summary.answeredCount + summary.skippedCount
  const averageSeconds =
    timedItemsCount > 0 ? Math.round(summary.totalSeconds / timedItemsCount) : null

  const totalTaggedMistakes = MISTAKE_TAGS.reduce(
    (acc, tag) => acc + (summary.mistakeBreakdown[tag] ?? 0),
    0,
  )

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader
        eyebrow="Session summary"
        title={displayTopic}
        description={
          summary.difficulty
            ? `${DIFFICULTY_LABELS[summary.difficulty]} difficulty · ${summary.totalQuestions} questions recorded by the server.`
            : `${summary.totalQuestions} questions recorded by the server.`
        }
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 gap-2"
              onClick={onBackToTopics}
            >
              <ArrowLeft
                aria-hidden="true"
                className="size-4 shrink-0"
                strokeWidth={1.5}
              />
              <span>Back to topics</span>
            </Button>
            <Button
              type="button"
              className="min-h-11 gap-2"
              onClick={onPracticeAgain}
            >
              <RotateCw
                aria-hidden="true"
                className="size-4 shrink-0"
                strokeWidth={1.5}
              />
              <span>Practice again</span>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-card">
          <CardHeader className="space-y-1">
            <CardDescription>Server score</CardDescription>
            <CardTitle className="font-heading text-4xl font-medium text-foreground tabular-nums">
              {Math.round(summary.scorePct)}%
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            {summary.correctCount} of {summary.totalQuestions} correct
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="space-y-1">
            <CardDescription>Outcomes</CardDescription>
            <CardTitle className="font-heading text-2xl font-medium text-foreground tabular-nums">
              {summary.correctCount}C · {summary.wrongCount}W
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            {summary.skippedCount} skipped · {summary.unansweredCount} unanswered
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="space-y-1">
            <CardDescription>Total time</CardDescription>
            <CardTitle className="font-heading text-2xl font-medium text-foreground tabular-nums">
              {formatDuration(summary.totalSeconds)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            {summary.totalCappedSeconds < summary.totalSeconds
              ? `Capped total: ${formatDuration(summary.totalCappedSeconds)}`
              : 'Measured server-side'}
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="space-y-1">
            <CardDescription>Average pace</CardDescription>
            <CardTitle className="font-heading text-2xl font-medium text-foreground tabular-nums">
              {averageSeconds !== null ? formatDuration(averageSeconds) : '—'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Per attempted or skipped item
          </CardContent>
        </Card>
      </div>

      <Card className="bg-card">
        <CardHeader className="space-y-1">
          <CardTitle className="font-heading text-xl font-medium text-foreground">
            Mistake DNA breakdown
          </CardTitle>
          <CardDescription>
            {totalTaggedMistakes === 0
              ? 'No tagged mistakes recorded in this session.'
              : `${totalTaggedMistakes} incorrect ${totalTaggedMistakes === 1 ? 'answer' : 'answers'} grouped by distractor pattern.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2.5">
            {MISTAKE_TAGS.map((tag) => (
              <MistakeTagChip
                key={tag}
                tag={tag}
                count={summary.mistakeBreakdown[tag] ?? 0}
              />
            ))}
          </div>
        </CardContent>
      </Card>

      <section aria-labelledby="review-heading" className="space-y-4">
        <h2
          id="review-heading"
          className="font-heading text-2xl font-medium text-foreground"
        >
          Question review
        </h2>

        <div className="space-y-3">
          {summary.items.map((item) => {
            const statusMeta = getItemStatusMeta(item)
            return (
              <details
                key={item.itemId}
                className="group overflow-hidden rounded-xl border border-border bg-card"
              >
                <summary className="flex min-h-11 cursor-pointer list-none items-start justify-between gap-3 p-4 hover:bg-surface-2/40 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading text-base font-medium text-foreground tabular-nums">
                        Q{item.position}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn(
                          'gap-1',
                          statusMeta.tone === 'correct' &&
                            'border-success/40 bg-[#EFF8F4] text-success',
                          statusMeta.tone === 'wrong' &&
                            'border-destructive/40 bg-destructive/5 text-destructive',
                          statusMeta.tone === 'skipped' &&
                            'border-border bg-surface-2 text-muted-foreground',
                          statusMeta.tone === 'unanswered' &&
                            'border-border bg-surface-2 text-muted-foreground',
                        )}
                      >
                        {statusMeta.tone === 'correct' && (
                          <CheckCircle2 aria-hidden="true" className="size-3.5" />
                        )}
                        {statusMeta.tone === 'wrong' && (
                          <XCircle aria-hidden="true" className="size-3.5" />
                        )}
                        {(statusMeta.tone === 'skipped' ||
                          statusMeta.tone === 'unanswered') && (
                          <MinusCircle aria-hidden="true" className="size-3.5" />
                        )}
                        <span>{statusMeta.label}</span>
                      </Badge>
                      {statusMeta.tone === 'wrong' && item.mistakeTag && (
                        <MistakeTagChip tag={item.mistakeTag} />
                      )}
                      {item.secondsTaken !== null && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                          <Clock aria-hidden="true" className="size-3.5" />
                          {formatDuration(item.secondsTaken)}
                        </span>
                      )}
                    </div>
                    <p className="text-sm leading-relaxed text-foreground break-words">
                      {item.stem}
                    </p>
                  </div>

                  <ChevronDown
                    aria-hidden="true"
                    className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                    strokeWidth={1.5}
                  />
                </summary>

                <div className="space-y-4 border-t border-border/70 bg-surface-2/30 p-4">
                  <ul className="grid gap-2">
                    {item.options.map((opt) => {
                      const isCorrect =
                        item.correctOptionId !== null &&
                        opt.id === item.correctOptionId
                      const isPickedWrong =
                        item.status === 'answered' &&
                        item.isCorrect === false &&
                        item.selectedOptionId === opt.id
                      return (
                        <li
                          key={opt.id}
                          className={cn(
                            'flex items-start gap-2.5 rounded-lg border px-3 py-2 text-sm',
                            isCorrect && 'border-success/50 bg-[#EFF8F4]',
                            isPickedWrong &&
                              'border-destructive/50 bg-destructive/5',
                            !isCorrect &&
                              !isPickedWrong &&
                              'border-border bg-card',
                          )}
                        >
                          <span className="mt-0.5 text-xs font-semibold uppercase text-muted-foreground">
                            {opt.id}.
                          </span>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <span className="block text-foreground break-words">
                              {opt.text}
                            </span>
                            {isCorrect && (
                              <span className="text-xs font-medium text-success">
                                Correct answer
                              </span>
                            )}
                            {isPickedWrong && (
                              <span className="text-xs font-medium text-destructive">
                                Your answer
                              </span>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>

                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                      Explanation
                    </p>
                    <p className="text-sm leading-relaxed text-foreground break-words">
                      {item.explanation ??
                        'Answer and explanation are withheld for unanswered questions.'}
                    </p>
                  </div>
                </div>
              </details>
            )
          })}
        </div>
      </section>
    </div>
  )
}
