import { useNavigate } from 'react-router'
import { ArrowRight, Lock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { MistakeDnaPills } from '@/components/ui-kit/MistakeDnaPills'
import {
  COMING_SOON_ROUNDS,
  DIAGNOSTIC_FEATURES,
  HOW_IT_WORKS_STEPS,
  LANDING_FAQ,
  MISTAKE_DNA_LENSES,
} from '@/config/brand'
import { useAuth } from '@/contexts/auth-context'

export function LandingPage() {
  const navigate = useNavigate()
  const { status, isSigningIn, isSupabaseConfigured, signInWithGoogle } =
    useAuth()

  const isSignedIn = status === 'authenticated'
  const isCheckingSession = status === 'loading'

  function handlePrimaryAction() {
    if (isSignedIn) {
      void navigate('/dashboard')
      return
    }
    if (!isSupabaseConfigured) {
      void navigate('/login')
      return
    }
    void signInWithGoogle('/dashboard')
  }

  return (
    <div className="space-y-24">
      {/* 1. Split Hero */}
      <section
        aria-labelledby="landing-hero-heading"
        className="grid gap-12 lg:grid-cols-12 lg:items-center"
      >
        <div className="space-y-6 lg:col-span-7">
          <div className="space-y-4">
            <p className="eyebrow-label">Aptitude-first placement prep</p>
            <h1
              id="landing-hero-heading"
              className="font-heading text-4xl leading-[1.1] font-medium tracking-tight text-foreground sm:text-5xl lg:text-[56px]"
            >
              Find why you lose marks in aptitude tests, then fix it.
            </h1>
            <div aria-hidden="true" className="gold-hairline" />
            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Calm quantitative, logical, and verbal practice built around one
              loop: diagnose the exact mistake behind a wrong answer, and
              practise that pattern until it holds under pressure.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <Button
              type="button"
              size="lg"
              disabled={isSigningIn || isCheckingSession}
              onClick={handlePrimaryAction}
              className="min-h-11 gap-2 px-6 text-sm font-medium"
            >
              <span>
                {isSignedIn
                  ? 'Go to dashboard'
                  : isSigningIn
                    ? 'Redirecting to Google...'
                    : 'Continue with Google'}
              </span>
              <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.5} />
            </Button>

            <a
              href="#how-it-works"
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              See how it works
            </a>
          </div>
        </div>

        {/* Code-built diagnostic preview card (honest 0/10 empty state) */}
        <div className="lg:col-span-5">
          <Card className="bg-card shadow-[var(--shadow-soft)]">
            <CardHeader className="space-y-2 border-b border-border pb-4">
              <div className="flex items-center justify-between gap-2">
                <p className="eyebrow-label">Diagnostic preview</p>
                <Badge variant="outline" className="gap-1 text-muted-foreground">
                  <Lock aria-hidden="true" className="size-3" strokeWidth={1.5} />
                  0/10 answered
                </Badge>
              </div>
              <CardTitle className="font-heading text-xl font-medium text-foreground">
                Where am I losing marks?
              </CardTitle>
              <CardDescription className="text-sm">
                Mistake DNA groups every miss by cause instead of giving a vague
                percentage score.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4 pt-5">
              <MistakeDnaPills />

              <div className="space-y-3 pt-1">
                {MISTAKE_DNA_LENSES.map((lens) => (
                  <div key={lens.key} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-foreground">
                        {lens.label}
                      </span>
                      <span className="text-muted-foreground tabular-nums">
                        0/10
                      </span>
                    </div>
                    <Progress
                      value={0}
                      aria-label={`${lens.label} preview progress 0 of 10`}
                    />
                  </div>
                ))}
              </div>

              <p className="text-xs text-muted-foreground">
                Answer 10 questions after signing in to populate your diagnostic
                breakdown.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* 2. How it works (3 numbered steps) */}
      <section
        id="how-it-works"
        aria-labelledby="how-it-works-heading"
        className="space-y-8"
      >
        <div className="space-y-2">
          <p className="eyebrow-label">How it works</p>
          <h2
            id="how-it-works-heading"
            className="font-heading text-3xl font-medium tracking-tight text-foreground sm:text-4xl"
          >
            Three steps from scattered practice to clear diagnosis
          </h2>
          <div aria-hidden="true" className="gold-hairline" />
        </div>

        <ol className="grid gap-6 md:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <li key={item.step}>
              <Card className="h-full bg-card">
                <CardHeader className="space-y-3">
                  <span className="font-display text-2xl font-medium text-gold-ink tabular-nums">
                    {item.step}
                  </span>
                  <CardTitle className="font-heading text-xl font-medium text-foreground">
                    {item.title}
                  </CardTitle>
                  <CardDescription className="text-sm leading-relaxed">
                    {item.description}
                  </CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* 3. Four diagnostic features */}
      <section
        id="features"
        aria-labelledby="features-heading"
        className="space-y-8"
      >
        <div className="space-y-2">
          <p className="eyebrow-label">Diagnostic loop</p>
          <h2
            id="features-heading"
            className="font-heading text-3xl font-medium tracking-tight text-foreground sm:text-4xl"
          >
            Built around the four questions that decide placement tests
          </h2>
          <div aria-hidden="true" className="gold-hairline" />
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          {DIAGNOSTIC_FEATURES.map((feature) => (
            <Card key={feature.id} className="bg-card">
              <CardHeader className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="font-heading text-xl font-medium text-foreground">
                    {feature.title}
                  </CardTitle>
                  <Badge variant="outline" className="shrink-0">
                    Coming soon
                  </Badge>
                </div>
                <p className="text-xs font-medium text-gold-ink">
                  {feature.question}
                </p>
                <CardDescription className="text-sm leading-relaxed">
                  {feature.description}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      {/* 4. Rounds coming soon strip (plain non-linking cards) */}
      <section aria-labelledby="rounds-strip-heading" className="space-y-6">
        <div className="space-y-2">
          <p className="eyebrow-label">Roadmap</p>
          <h2
            id="rounds-strip-heading"
            className="font-heading text-2xl font-medium tracking-tight text-foreground sm:text-3xl"
          >
            Rounds coming soon
          </h2>
          <div aria-hidden="true" className="gold-hairline" />
          <p className="max-w-2xl text-sm text-muted-foreground">
            Aptitude launches first so every question and answer key is
            verified. Later placement stages remain locked until aptitude is
            complete.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {COMING_SOON_ROUNDS.slice(0, 4).map((round) => (
            <Card key={round.slug} className="bg-surface-2/60">
              <CardHeader className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="font-heading text-base font-medium text-foreground">
                    {round.title}
                  </CardTitle>
                  <Badge variant="outline" className="shrink-0 text-muted-foreground">
                    Coming soon
                  </Badge>
                </div>
                <CardDescription className="text-xs leading-relaxed">
                  {round.description}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      {/* 5. Short FAQ */}
      <section id="faq" aria-labelledby="faq-heading" className="space-y-8">
        <div className="space-y-2">
          <p className="eyebrow-label">Questions</p>
          <h2
            id="faq-heading"
            className="font-heading text-3xl font-medium tracking-tight text-foreground sm:text-4xl"
          >
            Frequently asked
          </h2>
          <div aria-hidden="true" className="gold-hairline" />
        </div>

        <dl className="grid gap-6 sm:grid-cols-2">
          {LANDING_FAQ.map((entry) => (
            <div
              key={entry.question}
              className="rounded-lg border border-border bg-card p-6"
            >
              <dt className="font-heading text-lg font-medium text-foreground">
                {entry.question}
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {entry.answer}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
