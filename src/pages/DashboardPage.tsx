import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui-kit/ErrorState'
import { LockedFeatureCard } from '@/components/ui-kit/LockedFeatureCard'
import { MistakeDnaPills } from '@/components/ui-kit/MistakeDnaPills'
import { PageHeader } from '@/components/ui-kit/PageHeader'
import {
  ProgressChecklist,
  type ChecklistItem,
} from '@/components/ui-kit/ProgressChecklist'
import { DIAGNOSTIC_FEATURES } from '@/config/brand'
import { useAuth } from '@/contexts/auth-context'

function getFirstName(
  profileName: string | null | undefined,
  metaFullName: unknown,
): string | null {
  const raw =
    profileName?.trim() ||
    (typeof metaFullName === 'string' ? metaFullName.trim() : '')
  if (!raw) return null
  return raw.split(/\s+/)[0] ?? null
}

export function DashboardPage() {
  const { user, profile, isProfileLoading, profileError, refreshProfile } =
    useAuth()

  const firstName = getFirstName(profile?.name, user?.user_metadata?.full_name)
  const greeting = firstName ? `Hello, ${firstName}` : 'Your dashboard'

  const isProfileComplete = Boolean(
    profile?.name?.trim() && profile?.grad_year && profile?.target_role,
  )

  const checklistItems: ChecklistItem[] = [
    {
      id: 'signed-in',
      title: 'Signed in with Google',
      description: user?.email
        ? `Connected as ${user.email}`
        : 'Google session active',
      status: 'done',
    },
    {
      id: 'complete-profile',
      title: 'Complete your profile',
      description: isProfileComplete
        ? 'Name, graduation year, and target role saved.'
        : 'Add your name, graduation year, and target role.',
      status: isProfileComplete ? 'done' : 'todo',
      actionLabel: 'Complete profile',
      actionTo: '/profile',
    },
    {
      id: 'first-practice',
      title: 'First practice set',
      description: 'Answer 10 questions to unlock your Mistake DNA baseline.',
      status: 'soon',
      soonLabel: 'Opens soon',
    },
  ]

  return (
    <div className="space-y-9">
      <PageHeader
        eyebrow="Overview"
        title={greeting}
        description="Track your onboarding steps and see how your diagnostic insights unlock once practice rounds open."
      />

      {isProfileLoading && !profile && (
        <Card role="status" aria-live="polite" className="bg-card">
          <CardHeader className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Loading your profile...
            </p>
            <Skeleton className="h-5 w-48" />
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </CardContent>
        </Card>
      )}

      {profileError && !profile && (
        <ErrorState
          title="Profile unavailable"
          message={profileError}
          onRetry={() => void refreshProfile()}
          retryLabel="Retry loading profile"
          isRetrying={isProfileLoading}
        />
      )}

      <section aria-labelledby="checklist-section-heading">
        <h2 id="checklist-section-heading" className="sr-only">
          Getting started checklist
        </h2>
        <ProgressChecklist items={checklistItems} />
      </section>

      <section aria-labelledby="diagnostics-heading" className="space-y-5">
        <div className="space-y-2">
          <p className="eyebrow-label">Diagnostic lenses</p>
          <h2
            id="diagnostics-heading"
            className="font-heading text-2xl font-medium tracking-tight text-foreground"
          >
            Your four diagnostic questions
          </h2>
          <div aria-hidden="true" className="gold-hairline" />
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {DIAGNOSTIC_FEATURES.map((feature, index) => (
            <LockedFeatureCard
              key={feature.id}
              question={feature.question}
              title={feature.title}
              description={feature.description}
              unlockLabel="Answer 10 questions to unlock"
              currentCount={0}
              targetCount={10}
            >
              {index === 0 ? <MistakeDnaPills /> : undefined}
            </LockedFeatureCard>
          ))}
        </div>
      </section>
    </div>
  )
}
