import { useEffect } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui-kit/ErrorState'
import { BRAND } from '@/config/brand'
import {
  POST_LOGIN_REDIRECT_KEY,
  sanitizeInternalPath,
  useAuth,
} from '@/contexts/auth-context'

interface LoginLocationState {
  from?: string
}

export function LoginPage() {
  const {
    status,
    authError,
    isSigningIn,
    isSupabaseConfigured,
    supabaseConfigError,
    signInWithGoogle,
    retryAuth,
    clearAuthError,
  } = useAuth()
  const location = useLocation()

  const stateFrom = sanitizeInternalPath(
    (location.state as LoginLocationState | null)?.from,
  )
  const storedFrom =
    typeof window !== 'undefined'
      ? sanitizeInternalPath(
          window.sessionStorage.getItem(POST_LOGIN_REDIRECT_KEY),
        )
      : null
  const redirectTarget =
    stateFrom && stateFrom !== '/login'
      ? stateFrom
      : storedFrom && storedFrom !== '/login'
        ? storedFrom
        : '/dashboard'

  useEffect(() => {
    if (status === 'authenticated' && typeof window !== 'undefined') {
      window.sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY)
    }
  }, [status])

  if (status === 'authenticated') {
    return <Navigate to={redirectTarget} replace />
  }

  const isCheckingSession = status === 'loading'
  const showSessionRetry = status === 'error'

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
      {/* Left: Calm workspace explanation */}
      <div className="space-y-5 lg:col-span-6">
        <p className="eyebrow-label">Student workspace</p>
        <h1 className="font-heading text-3xl leading-[1.15] font-medium tracking-tight text-foreground sm:text-4xl">
          Sign in to your aptitude practice desk
        </h1>
        <div aria-hidden="true" className="gold-hairline" />
        <p className="max-w-lg text-base leading-relaxed text-muted-foreground">
          Free aptitude preparation focused on quantitative, logical, and verbal
          rounds. Your student profile is set up automatically on first sign-in.
        </p>

        <ul className="space-y-2.5 pt-2 text-sm text-muted-foreground">
          <li className="flex items-start gap-2.5">
            <ShieldCheck
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-gold-ink"
              strokeWidth={1.5}
            />
            <span>Free ₹0 Stage 1 account with no payment card required.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <ShieldCheck
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-gold-ink"
              strokeWidth={1.5}
            />
            <span>No third-party ad trackers or analytics scripts.</span>
          </li>
        </ul>
      </div>

      {/* Right: Sign-in panel */}
      <div className="space-y-5 lg:col-span-6">
        {authError && (
          <ErrorState
            title="Authentication error"
            message={authError}
            onRetry={showSessionRetry ? () => void retryAuth() : clearAuthError}
            retryLabel={showSessionRetry ? 'Retry check' : 'Dismiss'}
          />
        )}

        <Card className="bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="space-y-1.5">
            <CardTitle className="font-heading text-2xl font-medium text-foreground">
              Sign in
            </CardTitle>
            <CardDescription>
              {isCheckingSession
                ? 'Checking if you already have an active session...'
                : 'Continue with your Google account to open your dashboard.'}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {isCheckingSession && (
              <div
                role="status"
                aria-live="polite"
                className="space-y-2 rounded-lg border border-border bg-surface-2/60 p-3.5"
              >
                <p className="text-xs text-muted-foreground">
                  Checking your session...
                </p>
                <Skeleton className="h-2.5 w-2/3" />
              </div>
            )}

            <Button
              type="button"
              disabled={
                !isSupabaseConfigured || isSigningIn || isCheckingSession
              }
              className="min-h-11 w-full text-sm font-medium"
              aria-describedby="auth-google-note"
              onClick={() => void signInWithGoogle(redirectTarget)}
            >
              {isSigningIn
                ? 'Redirecting to Google...'
                : 'Continue with Google'}
            </Button>

            <p
              id="auth-google-note"
              className="text-xs leading-relaxed text-muted-foreground"
            >
              {BRAND.privacySummary}{' '}
              <Link
                to="/privacy"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Read privacy notice
              </Link>
              .
            </p>
          </CardContent>

          <CardFooter className="justify-between gap-2 border-t border-border bg-surface-2/40 py-3.5 text-xs">
            <Link
              to="/"
              className="inline-flex min-h-11 items-center font-medium text-muted-foreground hover:text-foreground sm:min-h-0"
            >
              Back home
            </Link>
            {stateFrom && (
              <span className="truncate text-muted-foreground">
                Sign in required for {stateFrom}
              </span>
            )}
          </CardFooter>
        </Card>

        {!isSupabaseConfigured && (
          <Card className="border-dashed bg-surface-2/50">
            <CardHeader className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="font-sans text-sm font-medium text-foreground">
                  Supabase client status
                </CardTitle>
                <Badge variant="secondary">Not configured</Badge>
              </div>
              <CardDescription className="text-xs">
                Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
                (sb_publishable_...) to .env.local when ready.
              </CardDescription>
            </CardHeader>
            {supabaseConfigError && (
              <CardContent>
                <p
                  role="status"
                  className="rounded-md bg-card px-3 py-2 text-xs text-muted-foreground"
                >
                  {supabaseConfigError}
                </p>
              </CardContent>
            )}
          </Card>
        )}
      </div>
    </div>
  )
}
