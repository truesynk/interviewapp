import { useEffect, useId, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  MinusCircle,
  SkipForward,
  XCircle,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { ErrorState } from '@/components/ui-kit/ErrorState'
import { cn } from '@/lib/utils'
import { MistakeTagChip } from './MistakeTagChip'
import {
  DIFFICULTY_LABELS,
  formatCountdown,
  formatDuration,
  type AnswerOptionId,
  type PracticeQuestionItem,
  type SubmitAnswerResponse,
} from './types'

interface PracticeSessionViewProps {
  topicLabel: string
  totalQuestions: number
  currentItem: PracticeQuestionItem
  feedback: SubmitAnswerResponse | null
  selectedOption: AnswerOptionId | null
  isSubmitting: boolean
  isAdvancing: boolean
  isFinishing: boolean
  error: string | null
  onSelectOption: (option: AnswerOptionId) => void
  onSubmit: () => void
  onSkip: () => void
  onNext: () => void
  onFinish: () => void
  onRetry?: () => void
  onBackToTopics: () => void
}

function getDeadlineMs(servedAt: string, seconds: number): number {
  const parsed = Date.parse(servedAt)
  if (!Number.isFinite(parsed)) {
    return Date.now() + seconds * 1000
  }
  return parsed + seconds * 1000
}

function computeRemainingSeconds(deadlineMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000))
}

export function PracticeSessionView({
  topicLabel,
  totalQuestions,
  currentItem,
  feedback,
  selectedOption,
  isSubmitting,
  isAdvancing,
  isFinishing,
  error,
  onSelectOption,
  onSubmit,
  onSkip,
  onNext,
  onFinish,
  onRetry,
  onBackToTopics,
}: PracticeSessionViewProps) {
  const radioGroupName = useId()
  const [deadlineMs] = useState(() =>
    getDeadlineMs(currentItem.servedAt, currentItem.seconds),
  )
  const [nowMs, setNowMs] = useState(() => Date.now())

  const remainingSeconds = computeRemainingSeconds(deadlineMs, nowMs)
  const isTimeUp = !feedback && remainingSeconds <= 0
  const isBusy = isSubmitting || isAdvancing || isFinishing

  useEffect(() => {
    if (feedback) return undefined
    if (remainingSeconds <= 0) return undefined

    const timerId = window.setInterval(() => {
      setNowMs(Date.now())
    }, 500)

    return () => {
      window.clearInterval(timerId)
    }
  }, [feedback, remainingSeconds])

  const progressPct =
    totalQuestions > 0
      ? Math.min(100, Math.round((currentItem.position / totalQuestions) * 100))
      : 0

  const isCorrectFeedback =
    feedback?.status === 'answered' && feedback.isCorrect === true
  const isWrongFeedback =
    feedback?.status === 'answered' && feedback.isCorrect === false
  const isSkippedFeedback = feedback?.status === 'skipped'

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          className="min-h-11 gap-2 px-3 text-muted-foreground hover:text-foreground"
          onClick={onBackToTopics}
          disabled={isBusy}
        >
          <ArrowLeft aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.5} />
          <span>Back to topics</span>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="shrink-0">
            {DIFFICULTY_LABELS[currentItem.difficulty]}
          </Badge>
          <div
            aria-live={isTimeUp ? 'polite' : 'off'}
            className={cn(
              'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium tabular-nums',
              feedback
                ? 'border-border bg-surface-2 text-muted-foreground'
                : isTimeUp
                  ? 'border-warning/50 bg-[#FDF7ED] text-warning'
                  : 'border-border bg-card text-foreground',
            )}
          >
            <Clock aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.5} />
            <span>
              {feedback
                ? `Recorded ${formatDuration(feedback.secondsTaken)}`
                : isTimeUp
                  ? '0:00'
                  : formatCountdown(remainingSeconds)}
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="min-w-0 text-sm font-medium text-gold-ink break-words">
            {topicLabel}
          </p>
          <p className="font-heading text-base font-medium text-foreground tabular-nums">
            Question {currentItem.position} of {totalQuestions}
          </p>
        </div>
        <Progress
          value={progressPct}
          aria-label={`Question ${currentItem.position} of ${totalQuestions}`}
        />
      </div>

      {isTimeUp && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-[#FDF7ED] px-4 py-3 text-sm text-foreground"
        >
          <Clock
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-warning"
            strokeWidth={1.5}
          />
          <div className="min-w-0 space-y-0.5">
            <p className="font-medium text-foreground">
              Time&apos;s up for this question
            </p>
            <p className="text-muted-foreground">
              You can still pick an option and submit—your full elapsed time is
              recorded honestly on the server.
            </p>
          </div>
        </div>
      )}

      {error && (
        <ErrorState
          title="Could not complete that action"
          message={error}
          onRetry={onRetry}
          isRetrying={isBusy}
        />
      )}

      <Card className="bg-card shadow-[var(--shadow-soft)]">
        <CardHeader className="border-b border-border/70 pb-4">
          <p className="eyebrow-label">
            Target pace: {formatDuration(currentItem.seconds)}
          </p>
        </CardHeader>

        <CardContent className="space-y-6 pt-5">
          <fieldset className="space-y-3" disabled={Boolean(feedback) || isBusy}>
            <legend className="mb-4 block w-full font-sans text-base font-medium leading-relaxed text-foreground break-words sm:text-lg">
              {currentItem.stem}
            </legend>

            <div className="grid gap-3">
              {currentItem.options.map((opt) => {
                const optionId = opt.id as AnswerOptionId
                const isSelected = feedback
                  ? feedback.selectedOptionId === optionId
                  : selectedOption === optionId
                const isCorrectChoice =
                  Boolean(feedback) && feedback?.correctOptionId === optionId
                const isWrongChoice =
                  feedback?.status === 'answered' &&
                  feedback.isCorrect === false &&
                  feedback.selectedOptionId === optionId

                return (
                  <label
                    key={optionId}
                    className={cn(
                      'group relative flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-sm leading-relaxed transition-colors',
                      'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
                      feedback ? 'cursor-default' : 'hover:border-primary/50 hover:bg-surface-2/40',
                      !feedback && isSelected
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-card',
                      isCorrectChoice && 'border-success bg-[#EFF8F4]',
                      isWrongChoice && 'border-destructive/60 bg-destructive/5',
                    )}
                  >
                    <input
                      type="radio"
                      name={radioGroupName}
                      value={optionId}
                      checked={isSelected}
                      onChange={() => onSelectOption(optionId)}
                      disabled={Boolean(feedback) || isBusy}
                      className="sr-only peer"
                    />
                    <span
                      aria-hidden="true"
                      className={cn(
                        'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border text-xs font-semibold uppercase',
                        !feedback && isSelected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-surface-2 text-foreground',
                        isCorrectChoice &&
                          'border-success bg-success text-primary-foreground',
                        isWrongChoice &&
                          'border-destructive bg-destructive text-destructive-foreground',
                      )}
                    >
                      {optionId}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="block text-foreground break-words">
                        {opt.text}
                      </span>
                      {isCorrectChoice && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                          <CheckCircle2 aria-hidden="true" className="size-3.5 shrink-0" />
                          Correct answer
                        </span>
                      )}
                      {isWrongChoice && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-destructive">
                          <XCircle aria-hidden="true" className="size-3.5 shrink-0" />
                          Your answer
                        </span>
                      )}
                    </div>
                  </label>
                )
              })}
            </div>
          </fieldset>

          {!feedback ? (
            <div className="flex flex-col-reverse gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 gap-2"
                onClick={onSkip}
                disabled={isBusy}
              >
                <SkipForward
                  aria-hidden="true"
                  className="size-4 shrink-0"
                  strokeWidth={1.5}
                />
                <span>{isSubmitting ? 'Saving...' : 'Skip question'}</span>
              </Button>

              <Button
                type="button"
                className="min-h-11 gap-2"
                onClick={onSubmit}
                disabled={!selectedOption || isBusy}
              >
                <span>{isSubmitting ? 'Submitting...' : 'Submit answer'}</span>
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 shrink-0"
                  strokeWidth={1.5}
                />
              </Button>
            </div>
          ) : (
            <div className="space-y-4 border-t border-border/70 pt-5">
              <div
                aria-live="polite"
                className={cn(
                  'space-y-3 rounded-lg border p-4',
                  isCorrectFeedback && 'border-success/40 bg-[#EFF8F4]',
                  isWrongFeedback && 'border-destructive/35 bg-destructive/5',
                  isSkippedFeedback && 'border-border bg-surface-2/70',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {isCorrectFeedback && (
                      <>
                        <CheckCircle2
                          aria-hidden="true"
                          className="size-5 shrink-0 text-success"
                          strokeWidth={1.75}
                        />
                        <p className="font-heading text-lg font-medium text-success">
                          Correct
                        </p>
                      </>
                    )}
                    {isWrongFeedback && (
                      <>
                        <XCircle
                          aria-hidden="true"
                          className="size-5 shrink-0 text-destructive"
                          strokeWidth={1.75}
                        />
                        <p className="font-heading text-lg font-medium text-destructive">
                          Incorrect
                        </p>
                      </>
                    )}
                    {isSkippedFeedback && (
                      <>
                        <MinusCircle
                          aria-hidden="true"
                          className="size-5 shrink-0 text-muted-foreground"
                          strokeWidth={1.75}
                        />
                        <p className="font-heading text-lg font-medium text-foreground">
                          Skipped
                        </p>
                      </>
                    )}
                  </div>

                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    Time taken: {formatDuration(feedback.secondsTaken)}
                    {feedback.cappedSeconds < feedback.secondsTaken
                      ? ` (capped ${formatDuration(feedback.cappedSeconds)})`
                      : ''}
                  </span>
                </div>

                {isWrongFeedback && feedback.mistakeTag && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      Mistake pattern:
                    </span>
                    <MistakeTagChip tag={feedback.mistakeTag} />
                  </div>
                )}

                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    Explanation
                  </p>
                  <p className="text-sm leading-relaxed text-foreground break-words">
                    {feedback.explanation}
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                {feedback.hasNextItem ? (
                  <Button
                    type="button"
                    className="min-h-11 w-full gap-2 sm:w-auto"
                    onClick={onNext}
                    disabled={isBusy}
                  >
                    <span>{isAdvancing ? 'Loading next...' : 'Next question'}</span>
                    <ArrowRight
                      aria-hidden="true"
                      className="size-4 shrink-0"
                      strokeWidth={1.5}
                    />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    className="min-h-11 w-full gap-2 sm:w-auto"
                    onClick={onFinish}
                    disabled={isBusy}
                  >
                    <span>
                      {isFinishing
                        ? 'Preparing summary...'
                        : 'Finish & view summary'}
                    </span>
                    <ArrowRight
                      aria-hidden="true"
                      className="size-4 shrink-0"
                      strokeWidth={1.5}
                    />
                  </Button>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
