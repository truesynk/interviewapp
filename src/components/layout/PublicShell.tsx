import { Link, NavLink, Outlet } from 'react-router'
import { BRAND } from '@/config/brand'
import { useAuth } from '@/contexts/auth-context'

export function PublicShell() {
  const { status } = useAuth()
  const isSignedIn = status === 'authenticated'

  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2.5 rounded-md px-1 text-foreground"
          >
            <span
              aria-hidden="true"
              className="inline-flex size-8 flex-col items-center justify-center rounded-md bg-primary text-xs font-semibold tracking-tight text-primary-foreground"
            >
              <span>{BRAND.shortMark}</span>
              <span className="mt-0.5 h-0.5 w-3.5 bg-gold" />
            </span>
            <span className="font-heading text-lg font-medium tracking-tight">
              {BRAND.name}
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex flex-wrap items-center gap-1 sm:gap-2"
          >
            <a
              href="/#how-it-works"
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              How it works
            </a>
            <a
              href="/#features"
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Features
            </a>
            <a
              href="/#faq"
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              FAQ
            </a>
            <NavLink
              to={isSignedIn ? '/dashboard' : '/login'}
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-primary transition-colors hover:bg-surface-2"
            >
              {isSignedIn ? 'Dashboard' : 'Sign in'}
            </NavLink>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-10 focus:outline-none sm:px-6 sm:py-16"
      >
        <Outlet />
      </main>

      <footer className="border-t border-border bg-surface-2/60">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-3 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>{BRAND.legalDisclaimer}</p>
          <div className="flex items-center gap-4">
            <Link
              to="/privacy"
              className="inline-flex min-h-11 items-center text-muted-foreground underline-offset-4 hover:text-foreground hover:underline sm:min-h-0"
            >
              Privacy
            </Link>
            <Link
              to="/login"
              className="inline-flex min-h-11 items-center text-muted-foreground underline-offset-4 hover:text-foreground hover:underline sm:min-h-0"
            >
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
