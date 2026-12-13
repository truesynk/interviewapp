import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui-kit/ErrorState'
import { useAuth } from '@/contexts/auth-context'
import { cn } from '@/lib/utils'

export function ProtectedRoute() {
  const { status, authError, retryAuth } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-md px-4 py-12">
        <Card role="status" aria-live="polite">
          <CardHeader className="space-y-2">
            <p className="text-sm font-medium text-foreground">
              Checking your session
            </p>
            <p className="text-xs text-muted-foreground">
              Verifying your Google sign-in status before opening this page.
            </p>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </CardContent>
        </Card>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="mx-auto max-w-md space-y-4 px-4 py-12">
        <ErrorState
          title="Could not verify session"
          message={authError ?? 'An unexpected authentication error occurred.'}
          onRetry={() => void retryAuth()}
        />
        <Link
          to="/login"
          className={cn(
            buttonVariants({ variant: 'outline', size: 'sm' }),
            'min-h-11',
          )}
        >
          Go to login
        </Link>
      </div>
    )
  }

  if (status === 'unauthenticated') {
    const target = `${location.pathname}${location.search}`
    return <Navigate to="/login" replace state={{ from: target }} />
  }

  return <Outlet />
}
