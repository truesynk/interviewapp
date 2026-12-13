import { lazy, Suspense } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import {
  BookOpen,
  ChevronsUpDown,
  Clock,
  Layers,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  User as UserIcon,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import { Skeleton } from '@/components/ui/skeleton'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ErrorState } from '@/components/ui-kit/ErrorState'
import { BRAND } from '@/config/brand'
import { useAuth } from '@/contexts/auth-context'
import { cn } from '@/lib/utils'

const Toaster = lazy(() =>
  import('@/components/ui/sonner').then((m) => ({ default: m.Toaster })),
)

function PageContentSkeleton() {
  return (
    <Card role="status" aria-live="polite" className="bg-card">
      <CardHeader className="space-y-2">
        <p className="text-xs text-muted-foreground">Loading view...</p>
        <Skeleton className="h-7 w-52" />
      </CardHeader>
      <CardContent className="space-y-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </CardContent>
    </Card>
  )
}

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/practice': 'Practice',
  '/rounds': 'Rounds',
  '/profile': 'Profile',
}

const MOBILE_TABS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/practice', label: 'Practice', icon: BookOpen },
  { to: '/rounds', label: 'Rounds', icon: Layers },
  { to: '/profile', label: 'Profile', icon: UserIcon },
] as const

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'S'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function AppShell() {
  const { pathname } = useLocation()
  const {
    user,
    profile,
    isSigningOut,
    authError,
    signOut,
    clearAuthError,
  } = useAuth()

  const pageTitle = PAGE_TITLES[pathname] ?? BRAND.name

  const metaName =
    typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : typeof user?.user_metadata?.name === 'string'
        ? user.user_metadata.name
        : null

  const displayName = profile?.name || metaName || user?.email || 'Student'
  const emailLabel = user?.email ?? ''
  const avatarUrl =
    typeof user?.user_metadata?.avatar_url === 'string'
      ? user.user_metadata.avatar_url
      : typeof user?.user_metadata?.picture === 'string'
        ? user.user_metadata.picture
        : undefined

  return (
    <TooltipProvider>
      <SidebarProvider>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <Sidebar collapsible="icon" className="border-r border-border">
        <SidebarHeader className="border-b border-border px-3 py-3">
          <Link
            to="/"
            className="flex min-h-11 items-center gap-2.5 rounded-md px-1 text-foreground"
          >
            <span
              aria-hidden="true"
              className="inline-flex size-8 shrink-0 flex-col items-center justify-center rounded-md bg-primary text-xs font-semibold tracking-tight text-primary-foreground"
            >
              <span>{BRAND.shortMark}</span>
              <span className="mt-0.5 h-0.5 w-3.5 bg-gold" />
            </span>
            <span className="truncate font-heading text-base font-medium tracking-tight group-data-[collapsible=icon]:hidden">
              {BRAND.name}
            </span>
          </Link>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Learn</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === '/dashboard'}
                    tooltip="Dashboard"
                    render={<Link to="/dashboard" className="min-h-11" />}
                  >
                    <LayoutDashboard aria-hidden="true" strokeWidth={1.5} />
                    <span>Dashboard</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === '/practice'}
                    tooltip="Practice"
                    render={<Link to="/practice" className="min-h-11" />}
                  >
                    <BookOpen aria-hidden="true" strokeWidth={1.5} />
                    <span>Practice</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton
                    type="button"
                    aria-disabled="true"
                    tooltip="Mock test (Opens soon)"
                    onClick={(event) => event.preventDefault()}
                    className="min-h-11"
                  >
                    <Clock aria-hidden="true" strokeWidth={1.5} />
                    <span>Mock test</span>
                  </SidebarMenuButton>
                  <SidebarMenuBadge className="text-[11px] text-muted-foreground">
                    Soon
                  </SidebarMenuBadge>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton
                    type="button"
                    aria-disabled="true"
                    tooltip="Revenge queue (Opens soon)"
                    onClick={(event) => event.preventDefault()}
                    className="min-h-11"
                  >
                    <RotateCcw aria-hidden="true" strokeWidth={1.5} />
                    <span>Revenge queue</span>
                  </SidebarMenuButton>
                  <SidebarMenuBadge className="text-[11px] text-muted-foreground">
                    Soon
                  </SidebarMenuBadge>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup>
            <SidebarGroupLabel>Rounds</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === '/rounds'}
                    tooltip="Rounds"
                    render={<Link to="/rounds" className="min-h-11" />}
                  >
                    <Layers aria-hidden="true" strokeWidth={1.5} />
                    <span>Rounds</span>
                  </SidebarMenuButton>
                  {pathname !== '/rounds' && (
                    <SidebarMenuBadge className="text-[11px] text-muted-foreground">
                      Soon
                    </SidebarMenuBadge>
                  )}
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="border-t border-border p-2">
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <SidebarMenuButton
                      size="lg"
                      aria-label="Account menu"
                      className="min-h-12 w-full justify-between"
                    />
                  }
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar className="size-8 shrink-0">
                      {avatarUrl && (
                        <AvatarImage
                          src={avatarUrl}
                          alt={displayName}
                          referrerPolicy="no-referrer"
                        />
                      )}
                      <AvatarFallback>{getInitials(displayName)}</AvatarFallback>
                    </Avatar>
                    <div className="grid min-w-0 text-left text-xs leading-tight group-data-[collapsible=icon]:hidden">
                      <span className="truncate font-medium text-foreground">
                        {displayName}
                      </span>
                      {emailLabel && (
                        <span className="truncate text-muted-foreground">
                          {emailLabel}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronsUpDown
                    aria-hidden="true"
                    className="ml-auto size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden"
                    strokeWidth={1.5}
                  />
                </DropdownMenuTrigger>

                <DropdownMenuContent side="top" align="start" className="w-56">
                  <DropdownMenuItem render={<Link to="/profile" />}>
                    <UserIcon aria-hidden="true" strokeWidth={1.5} />
                    <span>Profile</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={isSigningOut}
                    onClick={() => void signOut()}
                  >
                    <LogOut aria-hidden="true" strokeWidth={1.5} />
                    <span>{isSigningOut ? 'Signing out...' : 'Sign out'}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="bg-background">
        <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <SidebarTrigger className="hidden min-h-11 min-w-11 md:inline-flex" />
            <Link
              to="/"
              aria-label={BRAND.name}
              className="inline-flex size-8 shrink-0 flex-col items-center justify-center rounded-md bg-primary text-xs font-semibold text-primary-foreground md:hidden"
            >
              <span>{BRAND.shortMark}</span>
              <span className="mt-0.5 h-0.5 w-3.5 bg-gold" />
            </Link>
            <p className="truncate text-sm font-medium text-foreground">
              {pageTitle}
            </p>
          </div>

          <div className="flex min-w-0 items-center gap-2">
            <Link
              to="/profile"
              className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              <Avatar size="sm" className="shrink-0">
                {avatarUrl && (
                  <AvatarImage
                    src={avatarUrl}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                  />
                )}
                <AvatarFallback>{getInitials(displayName)}</AvatarFallback>
              </Avatar>
              <span className="hidden max-w-40 truncate sm:inline">
                {displayName}
              </span>
            </Link>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-6 pb-24 focus:outline-none sm:px-6 sm:pt-8 md:pb-12"
        >
          {authError && (
            <div className="mb-6">
              <ErrorState
                title="Action could not be completed"
                message={authError}
                onRetry={clearAuthError}
                retryLabel="Dismiss"
              />
            </div>
          )}
          <Suspense fallback={<PageContentSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
      </SidebarInset>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-xs md:hidden"
      >
        <ul className="grid grid-cols-4 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <li key={tab.to}>
                <NavLink
                  to={tab.to}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-12 flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium transition-colors',
                      isActive
                        ? 'text-primary'
                        : 'text-muted-foreground hover:text-foreground',
                    )
                  }
                >
                  <Icon aria-hidden="true" className="size-4" strokeWidth={1.5} />
                  <span>{tab.label}</span>
                </NavLink>
              </li>
            )
          })}
        </ul>
      </nav>
      <Suspense fallback={null}>
        <Toaster position="bottom-right" />
      </Suspense>
    </SidebarProvider>
    </TooltipProvider>
  )
}
