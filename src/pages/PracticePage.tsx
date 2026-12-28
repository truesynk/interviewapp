import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, BookOpen, PlayCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EmptyState } from '@/components/ui-kit/EmptyState'
import { ErrorState } from '@/components/ui-kit/ErrorState'
import { PageHeader } from '@/components/ui-kit/PageHeader'
import { PRACTICE_TOPICS, type PracticeTopicSeed } from '@/config/brand'
import { useAuth } from '@/contexts/auth-context'
import {
  fetchActivePracticeSession,
  fetchActiveQuantGenerators,
  fetchNextPracticeItem,
  finishPracticeSession,
  PracticeApiError,
  startPracticeSession,
  submitPracticeAnswer,
} from '@/features/practice/api'
import { PracticeSessionView } from '@/features/practice/PracticeSessionView'
import { PracticeSummaryView } from '@/features/practice/PracticeSummaryView'
import { PracticeTopicCard } from '@/features/practice/PracticeTopicCard'
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  SESSION_LENGTH_OPTIONS,
  formatDuration,
  formatTopicSlugFallback,
  type ActiveSessionResumeState,
  type AnswerOptionId,
  type Difficulty,
  type FinishSessionResponse,
  type GeneratorCatalogItem,
  type PracticeQuestionItem,
  type SessionLengthOption,
  type SubmitAnswerResponse,
} from '@/features/practice/types'
import { supabase as defaultSupabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import type { SupabaseClient } from '@supabase/supabase-js'

interface PracticePageProps {
  client?: SupabaseClient | null
}

type ViewMode = 'hub' | 'session' | 'summary'
type FailedAction =
  | { kind: 'submit'; option: AnswerOptionId | 'skip' }
  | { kind: 'next' }
  | { kind: 'finish' }
  | null

function ComingSoonTopicGrid({
  topics,
}: {
  topics: readonly PracticeTopicSeed[]
}) {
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

function CatalogSkeletonGrid() {
  return (
    <div
      aria-label="Loading quantitative topics"
      className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
    >
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <Card key={index} className="bg-card">
          <CardHeader className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <Skeleton className="h-6 w-3/4" />
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-2/3" />
            </div>
          </CardHeader>
          <CardContent className="space-y-3 border-t border-border bg-surface-2/40 pt-4">
            <Skeleton className="h-3 w-36" />
            <Skeleton className="h-11 w-full rounded-lg" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function getFriendlyError(err: unknown, fallback: string): string {
  if (err instanceof PracticeApiError) return err.message
  return fallback
}

export function PracticePage({ client: clientProp }: PracticePageProps = {}) {
  const { user } = useAuth()
  const client = clientProp !== undefined ? clientProp : defaultSupabase

  const [viewMode, setViewMode] = useState<ViewMode>('hub')

  // Catalog state
  const [quantTopics, setQuantTopics] = useState<GeneratorCatalogItem[]>([])
  const [isCatalogLoading, setIsCatalogLoading] = useState(() => client !== null)
  const [catalogError, setCatalogError] = useState<string | null>(() =>
    client === null
      ? 'Practice topics are unavailable right now. Please check your configuration.'
      : null,
  )

  // Resume state
  const [resumeState, setResumeState] =
    useState<ActiveSessionResumeState | null>(null)
  const [resumeDismissed, setResumeDismissed] = useState(false)
  const [isResumeActionBusy, setIsResumeActionBusy] = useState(false)
  const [resumeError, setResumeError] = useState<string | null>(null)

  // Setup dialog state
  const [setupTopic, setSetupTopic] = useState<GeneratorCatalogItem | null>(
    null,
  )
  const [setupDifficulty, setSetupDifficulty] = useState<Difficulty>('medium')
  const [setupCount, setSetupCount] = useState<SessionLengthOption>(5)
  const [isStarting, setIsStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)

  // Active session state
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [sessionTopicSlug, setSessionTopicSlug] = useState<string | null>(null)
  const [sessionTopicLabel, setSessionTopicLabel] = useState<string>(
    'Quantitative practice',
  )
  const [totalQuestions, setTotalQuestions] = useState(0)
  const [currentItem, setCurrentItem] = useState<PracticeQuestionItem | null>(
    null,
  )
  const [selectedOption, setSelectedOption] = useState<AnswerOptionId | null>(
    null,
  )
  const [feedback, setFeedback] = useState<SubmitAnswerResponse | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isAdvancing, setIsAdvancing] = useState(false)
  const [isFinishing, setIsFinishing] = useState(false)
  const [sessionError, setSessionError] = useState<string | null>(null)
  const [lastFailedAction, setLastFailedAction] = useState<FailedAction>(null)

  // Summary state
  const [summary, setSummary] = useState<FinishSessionResponse | null>(null)

  const logicalTopics = PRACTICE_TOPICS.filter((t) => t.category === 'logical')
  const verbalTopics = PRACTICE_TOPICS.filter((t) => t.category === 'verbal')
  const comingSoonAll = PRACTICE_TOPICS.filter((t) => t.category !== 'quant')

  const resolveTopicLabel = useCallback(
    (slug: string | null): string => {
      if (!slug) return 'Quantitative practice'
      const matched = quantTopics.find((topic) => topic.slug === slug)
      return matched ? matched.name : formatTopicSlugFallback(slug)
    },
    [quantTopics],
  )

  const loadCatalog = useCallback(async () => {
    if (!client) {
      setQuantTopics([])
      setIsCatalogLoading(false)
      setCatalogError(
        'Practice topics are unavailable right now. Please check your configuration.',
      )
      return
    }

    setIsCatalogLoading(true)
    setCatalogError(null)
    try {
      const items = await fetchActiveQuantGenerators(client)
      setQuantTopics(items)
    } catch (err) {
      setQuantTopics([])
      setCatalogError(
        getFriendlyError(
          err,
          "We couldn't load quantitative topics right now. Please try again.",
        ),
      )
    } finally {
      setIsCatalogLoading(false)
    }
  }, [client])

  const loadActiveSession = useCallback(async () => {
    if (!client || !user) {
      setResumeState(null)
      return
    }
    const active = await fetchActivePracticeSession(client)
    setResumeState(active)
    setResumeDismissed(false)
    setResumeError(null)
  }, [client, user])

  useEffect(() => {
    let active = true

    if (!client) {
      return () => {
        active = false
      }
    }

    void (async () => {
      try {
        const items = await fetchActiveQuantGenerators(client)
        if (!active) return
        setQuantTopics(items)
        setCatalogError(null)
      } catch (err) {
        if (!active) return
        setQuantTopics([])
        setCatalogError(
          getFriendlyError(
            err,
            "We couldn't load quantitative topics right now. Please try again.",
          ),
        )
      } finally {
        if (active) setIsCatalogLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [client])

  useEffect(() => {
    let active = true

    if (!client || !user) {
      return () => {
        active = false
      }
    }

    void (async () => {
      const found = await fetchActivePracticeSession(client)
      if (!active) return
      setResumeState(found)
      setResumeDismissed(false)
      setResumeError(null)
    })()

    return () => {
      active = false
    }
  }, [client, user])

  const handleOpenSetup = (topic: GeneratorCatalogItem) => {
    setSetupTopic(topic)
    setSetupDifficulty('medium')
    setSetupCount(5)
    setStartError(null)
  }

  const handleStartSession = async () => {
    if (!client || !setupTopic) return
    setIsStarting(true)
    setStartError(null)
    try {
      const data = await startPracticeSession(client, {
        topicSlug: setupTopic.slug,
        difficulty: setupDifficulty,
        questionCount: setupCount,
      })
      setSessionId(data.sessionId)
      setSessionTopicSlug(data.topicSlug)
      setSessionTopicLabel(setupTopic.name)
      setTotalQuestions(data.totalQuestions)
      setCurrentItem(data.currentItem)
      setSelectedOption(null)
      setFeedback(null)
      setSessionError(null)
      setLastFailedAction(null)
      setSummary(null)
      setResumeState(null)
      setResumeDismissed(true)
      setSetupTopic(null)
      setViewMode('session')
    } catch (err) {
      setStartError(
        getFriendlyError(
          err,
          "We couldn't start your practice session right now. Please try again.",
        ),
      )
    } finally {
      setIsStarting(false)
    }
  }

  const handleFinishById = useCallback(
    async (targetSessionId: string) => {
      if (!client) return
      const finished = await finishPracticeSession(client, targetSessionId)
      setSummary(finished)
      setSessionTopicSlug(finished.topicSlug)
      setSessionTopicLabel(resolveTopicLabel(finished.topicSlug))
      setResumeState(null)
      setViewMode('summary')
    },
    [client, resolveTopicLabel],
  )

  const handleResumeAction = async () => {
    if (!client || !resumeState) return
    setResumeError(null)

    if (resumeState.kind === 'served') {
      setSessionId(resumeState.sessionId)
      setSessionTopicSlug(resumeState.currentItem.topicSlug)
      setSessionTopicLabel(
        resolveTopicLabel(resumeState.currentItem.topicSlug),
      )
      setTotalQuestions(resumeState.totalQuestions)
      setCurrentItem(resumeState.currentItem)
      setSelectedOption(null)
      setFeedback(null)
      setSessionError(null)
      setLastFailedAction(null)
      setViewMode('session')
      return
    }

    setIsResumeActionBusy(true)
    try {
      if (resumeState.kind === 'pending') {
        const next = await fetchNextPracticeItem(client, resumeState.sessionId)
        if (next.allComplete || !next.item) {
          await handleFinishById(resumeState.sessionId)
          return
        }
        setSessionId(resumeState.sessionId)
        setSessionTopicSlug(next.item.topicSlug)
        setSessionTopicLabel(resolveTopicLabel(next.item.topicSlug))
        setTotalQuestions(resumeState.totalQuestions)
        setCurrentItem(next.item)
        setSelectedOption(null)
        setFeedback(null)
        setSessionError(null)
        setLastFailedAction(null)
        setViewMode('session')
        return
      }

      await handleFinishById(resumeState.sessionId)
    } catch (err) {
      setResumeError(
        getFriendlyError(
          err,
          "We couldn't resume that session right now. Please try again.",
        ),
      )
    } finally {
      setIsResumeActionBusy(false)
    }
  }

  const executeSubmit = async (option: AnswerOptionId | 'skip') => {
    if (!client || !sessionId || !currentItem) return
    setIsSubmitting(true)
    setSessionError(null)
    setLastFailedAction(null)
    try {
      const result = await submitPracticeAnswer(client, {
        sessionId,
        itemId: currentItem.itemId,
        selectedOptionId: option,
      })
      setFeedback(result)
    } catch (err) {
      setLastFailedAction({ kind: 'submit', option })
      setSessionError(
        getFriendlyError(
          err,
          "We couldn't submit your answer right now. Please try again.",
        ),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleNext = async () => {
    if (!client || !sessionId) return
    setIsAdvancing(true)
    setSessionError(null)
    setLastFailedAction(null)
    try {
      const next = await fetchNextPracticeItem(client, sessionId)
      if (next.allComplete || !next.item) {
        setIsAdvancing(false)
        setIsFinishing(true)
        await handleFinishById(sessionId)
        return
      }
      setCurrentItem(next.item)
      if (next.item.topicSlug) {
        setSessionTopicSlug(next.item.topicSlug)
        setSessionTopicLabel(resolveTopicLabel(next.item.topicSlug))
      }
      setSelectedOption(null)
      setFeedback(null)
    } catch (err) {
      setLastFailedAction({ kind: 'next' })
      setSessionError(
        getFriendlyError(
          err,
          "We couldn't load the next question right now. Please try again.",
        ),
      )
    } finally {
      setIsAdvancing(false)
      setIsFinishing(false)
    }
  }

  const handleFinish = async () => {
    if (!client || !sessionId) return
    setIsFinishing(true)
    setSessionError(null)
    setLastFailedAction(null)
    try {
      await handleFinishById(sessionId)
    } catch (err) {
      setLastFailedAction({ kind: 'finish' })
      setSessionError(
        getFriendlyError(
          err,
          "We couldn't finish this session and build your summary. Please try again.",
        ),
      )
    } finally {
      setIsFinishing(false)
    }
  }

  const handleRetryFailedAction = () => {
    if (!lastFailedAction) return
    if (lastFailedAction.kind === 'submit') {
      void executeSubmit(lastFailedAction.option)
    } else if (lastFailedAction.kind === 'next') {
      void handleNext()
    } else if (lastFailedAction.kind === 'finish') {
      void handleFinish()
    }
  }

  const handleBackToTopics = () => {
    setViewMode('hub')
    setSessionError(null)
    setLastFailedAction(null)
    void loadActiveSession()
  }

  const handlePracticeAgain = () => {
    const slug = summary?.topicSlug ?? sessionTopicSlug
    const matchingTopic = slug
      ? quantTopics.find((topic) => topic.slug === slug)
      : undefined
    setViewMode('hub')
    if (matchingTopic) {
      setSetupTopic(matchingTopic)
      setSetupDifficulty(summary?.difficulty ?? 'medium')
      setSetupCount(5)
      setStartError(null)
    }
  }

  if (viewMode === 'session' && currentItem && sessionId) {
    return (
      <PracticeSessionView
        key={currentItem.itemId}
        topicLabel={sessionTopicLabel}
        totalQuestions={totalQuestions}
        currentItem={currentItem}
        feedback={feedback}
        selectedOption={selectedOption}
        isSubmitting={isSubmitting}
        isAdvancing={isAdvancing}
        isFinishing={isFinishing}
        error={sessionError}
        onSelectOption={setSelectedOption}
        onSubmit={() => {
          if (selectedOption) void executeSubmit(selectedOption)
        }}
        onSkip={() => void executeSubmit('skip')}
        onNext={() => void handleNext()}
        onFinish={() => void handleFinish()}
        onRetry={lastFailedAction ? handleRetryFailedAction : undefined}
        onBackToTopics={handleBackToTopics}
      />
    )
  }

  if (viewMode === 'summary' && summary) {
    return (
      <PracticeSummaryView
        summary={summary}
        topicLabel={resolveTopicLabel(summary.topicSlug ?? sessionTopicSlug)}
        onPracticeAgain={handlePracticeAgain}
        onBackToTopics={handleBackToTopics}
      />
    )
  }

  const renderQuantSection = () => {
    if (isCatalogLoading) {
      return <CatalogSkeletonGrid />
    }
    if (catalogError) {
      return (
        <ErrorState
          title="Could not load quantitative topics"
          message={catalogError}
          onRetry={() => void loadCatalog()}
          isRetrying={isCatalogLoading}
        />
      )
    }
    if (quantTopics.length === 0) {
      return (
        <EmptyState
          icon={BookOpen}
          title="No quantitative topics available"
          description="Active practice topics are not available right now. Please check back soon."
        />
      )
    }
    return (
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {quantTopics.map((topic) => (
          <PracticeTopicCard
            key={topic.slug}
            topic={topic}
            onSelect={handleOpenSetup}
          />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Aptitude hub"
        title="Practice"
        description="Interactive quantitative sets with server-checked timing and Mistake DNA feedback. Logical and verbal tracks open in the next update."
      />

      {resumeState && !resumeDismissed && (
        <Card
          role="region"
          aria-label="Continue your active session"
          className="border-gold/50 bg-[#FDFBF6] shadow-[var(--shadow-soft)]"
        >
          <CardHeader className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-gold-ink">
                <PlayCircle
                  aria-hidden="true"
                  className="size-4 shrink-0"
                  strokeWidth={1.75}
                />
                <p className="text-xs font-semibold uppercase tracking-[0.06em]">
                  Active session
                </p>
              </div>
              {resumeState.difficulty && (
                <Badge variant="outline">
                  {DIFFICULTY_LABELS[resumeState.difficulty]}
                </Badge>
              )}
            </div>
            <CardTitle className="font-heading text-xl font-medium text-foreground">
              Continue your active session
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground tabular-nums">
              {resumeState.kind === 'served'
                ? `Question ${resumeState.currentItem.position} of ${resumeState.totalQuestions} is open (${resumeState.completedCount} completed).`
                : resumeState.kind === 'pending'
                  ? `${resumeState.completedCount} of ${resumeState.totalQuestions} completed. Ready for Question ${resumeState.nextPosition}.`
                  : `All ${resumeState.totalQuestions} questions are complete and ready for your summary.`}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3">
            {resumeError && (
              <ErrorState
                title="Could not resume session"
                message={resumeError}
                onRetry={() => void handleResumeAction()}
                isRetrying={isResumeActionBusy}
              />
            )}

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <Button
                type="button"
                className="min-h-11 gap-2"
                onClick={() => void handleResumeAction()}
                disabled={isResumeActionBusy}
              >
                <span>
                  {isResumeActionBusy
                    ? 'Loading...'
                    : resumeState.kind === 'served'
                      ? 'Resume session'
                      : resumeState.kind === 'pending'
                        ? `Continue to Question ${resumeState.nextPosition}`
                        : 'View summary'}
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 shrink-0"
                  strokeWidth={1.5}
                />
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setResumeDismissed(true)}
                disabled={isResumeActionBusy}
              >
                Start new
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="all" className="space-y-6">
        <TabsList className="h-auto flex-wrap gap-1 bg-surface-2 p-1">
          <TabsTrigger value="all" className="min-h-11 px-4">
            All
          </TabsTrigger>
          <TabsTrigger value="quant" className="min-h-11 px-4">
            Quantitative
          </TabsTrigger>
          <TabsTrigger value="logical" className="min-h-11 px-4">
            Logical
          </TabsTrigger>
          <TabsTrigger value="verbal" className="min-h-11 px-4">
            Verbal
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-8">
          <section aria-labelledby="quant-all-heading" className="space-y-4">
            <h2
              id="quant-all-heading"
              className="font-heading text-2xl font-medium text-foreground"
            >
              Quantitative practice
            </h2>
            {renderQuantSection()}
          </section>

          <section aria-labelledby="upcoming-tracks-heading" className="space-y-4">
            <h2
              id="upcoming-tracks-heading"
              className="font-heading text-2xl font-medium text-foreground"
            >
              Logical &amp; verbal tracks
            </h2>
            <ComingSoonTopicGrid topics={comingSoonAll} />
          </section>
        </TabsContent>

        <TabsContent value="quant">{renderQuantSection()}</TabsContent>
        <TabsContent value="logical">
          <ComingSoonTopicGrid topics={logicalTopics} />
        </TabsContent>
        <TabsContent value="verbal">
          <ComingSoonTopicGrid topics={verbalTopics} />
        </TabsContent>
      </Tabs>

      <Dialog
        open={Boolean(setupTopic)}
        onOpenChange={(open) => {
          if (!open && !isStarting) {
            setSetupTopic(null)
            setStartError(null)
          }
        }}
      >
        <DialogContent className="bg-card p-5 sm:max-w-md">
          {setupTopic && (
            <>
              <DialogHeader className="space-y-2 pr-8">
                <p className="eyebrow-label">Configure session</p>
                <DialogTitle className="font-heading text-2xl font-medium text-foreground break-words">
                  {setupTopic.name}
                </DialogTitle>
                <DialogDescription className="text-sm leading-relaxed text-muted-foreground break-words">
                  {setupTopic.description}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5 py-2">
                <fieldset className="space-y-2.5" disabled={isStarting}>
                  <legend className="text-sm font-medium text-foreground">
                    Difficulty
                  </legend>
                  <div className="grid grid-cols-3 gap-2">
                    {DIFFICULTIES.map((diff) => {
                      const active = setupDifficulty === diff
                      return (
                        <label
                          key={diff}
                          className={cn(
                            'flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-lg border px-2 py-2 text-center transition-colors',
                            'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
                            active
                              ? 'border-primary bg-primary/5 text-primary'
                              : 'border-border bg-card text-foreground hover:bg-surface-2/50',
                          )}
                        >
                          <input
                            type="radio"
                            name="setup-difficulty"
                            value={diff}
                            checked={active}
                            onChange={() => setSetupDifficulty(diff)}
                            className="sr-only"
                          />
                          <span className="text-sm font-medium">
                            {DIFFICULTY_LABELS[diff]}
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatDuration(setupTopic.defaultSeconds[diff])}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </fieldset>

                <fieldset className="space-y-2.5" disabled={isStarting}>
                  <legend className="text-sm font-medium text-foreground">
                    Session length
                  </legend>
                  <div className="grid grid-cols-2 gap-2">
                    {SESSION_LENGTH_OPTIONS.map((length) => {
                      const active = setupCount === length
                      return (
                        <label
                          key={length}
                          className={cn(
                            'flex min-h-11 cursor-pointer items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium transition-colors tabular-nums',
                            'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
                            active
                              ? 'border-primary bg-primary/5 text-primary'
                              : 'border-border bg-card text-foreground hover:bg-surface-2/50',
                          )}
                        >
                          <input
                            type="radio"
                            name="setup-length"
                            value={length}
                            checked={active}
                            onChange={() => setSetupCount(length)}
                            className="sr-only"
                          />
                          <span>{length} questions</span>
                        </label>
                      )
                    })}
                  </div>
                </fieldset>

                <p className="rounded-lg border border-border/80 bg-surface-2/60 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
                  Starting a new session replaces any active practice session.
                </p>

                {startError && (
                  <ErrorState
                    title="Could not start session"
                    message={startError}
                  />
                )}
              </div>

              <DialogFooter className="-mx-5 -mb-5 rounded-b-xl bg-surface-2/60 p-4">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => setSetupTopic(null)}
                  disabled={isStarting}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  className="min-h-11 gap-2"
                  onClick={() => void handleStartSession()}
                  disabled={isStarting}
                >
                  <span>{isStarting ? 'Starting...' : 'Start practice'}</span>
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 shrink-0"
                    strokeWidth={1.5}
                  />
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
