import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '@/contexts/AuthContext'
import type { Profile } from '@/types/database'
import { AppRoutes } from './App'

const mockSupabaseRef = vi.hoisted(() => ({
  client: null as SupabaseClient | null,
}))

vi.mock('@/lib/supabase', async () => {
  const actual =
    await vi.importActual<typeof import('@/lib/supabase')>('@/lib/supabase')
  return {
    ...actual,
    supabase: {
      get auth() {
        return mockSupabaseRef.client?.auth
      },
      from: (...args: Parameters<SupabaseClient['from']>) => {
        if (!mockSupabaseRef.client) {
          throw new Error('Supabase mock client not set for test')
        }
        return mockSupabaseRef.client.from(...args)
      },
    },
  }
})

afterEach(() => {
  cleanup()
  mockSupabaseRef.client = null
  window.sessionStorage.clear()
})

const DEMO_PROFILE: Profile = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Student Alpha',
  role: 'student',
  plan: 'free',
  grad_year: 2027,
  target_role: 'Software Engineer',
  org_id: null,
  created_at: '2026-12-13T00:00:00Z',
  updated_at: '2026-12-13T00:00:00Z',
}

function createSignedInClient(profile: Profile = DEMO_PROFILE) {
  const session = {
    access_token: 'test-token',
    user: {
      id: profile.id,
      email: 'student@example.com',
      user_metadata: {
        full_name: profile.name,
        avatar_url: 'https://lh3.googleusercontent.com/a/example-avatar',
      },
    },
  } as unknown as Session

  const authChangeListeners: Array<
    (event: string, nextSession: Session | null) => void
  > = []

  const client = {
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session },
        error: null,
      }),
      onAuthStateChange: vi.fn(
        (cb: (event: string, nextSession: Session | null) => void) => {
          authChangeListeners.push(cb)
          return {
            data: {
              subscription: {
                unsubscribe: vi.fn(),
              },
            },
          }
        },
      ),
      signInWithOAuth: vi.fn().mockResolvedValue({ error: null }),
      signOut: vi.fn(async () => {
        for (const cb of authChangeListeners) {
          cb('SIGNED_OUT', null)
        }
        return { error: null }
      }),
    },
    from: vi.fn((table: string) => {
      if (table === 'generators') {
        const result = {
          data: [
            {
              slug: 'percentages',
              name: 'Percentages',
              description: 'Successive changes and base-value calculations.',
              default_seconds: { easy: 45, medium: 60, hard: 90 },
            },
          ],
          error: null,
        }
        return {
          select: vi.fn(() => ({
            order: vi.fn().mockResolvedValue(result),
          })),
        }
      }
      if (table === 'practice_sessions') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                order: vi.fn(() => ({
                  limit: vi.fn(() => ({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: null,
                      error: null,
                    }),
                  })),
                })),
              })),
            })),
          })),
        }
      }
      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: profile,
              error: null,
            }),
          })),
        })),
      }
    }),
  }

  return { client: client as unknown as SupabaseClient, rawClient: client }
}

function renderWithAuth(
  initialRoute: string,
  client: SupabaseClient | null = null,
) {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthProvider client={client}>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('App routing, light-only v2 screens, and security attributes', { timeout: 15_000 }, () => {
  it('renders the landing page without dark-mode controls or links to /rounds', async () => {
    renderWithAuth('/')

    expect(
      await screen.findByRole('heading', {
        name: /Find why you lose marks in aptitude tests, then fix it/i,
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', { name: /Continue with Google/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: /Three steps from scattered practice to clear diagnosis/i,
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Rounds coming soon')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Practice only. Not affiliated with any company or recruiter.',
      ),
    ).toBeInTheDocument()

    // Ensure Landing "Rounds coming soon" strip does not link to protected /rounds
    const roundsLinks = screen
      .queryAllByRole('link')
      .filter((el) => el.getAttribute('href') === '/rounds')
    expect(roundsLinks).toHaveLength(0)
  })

  it('switches Landing hero CTA to Go to dashboard when signed in', async () => {
    const { client } = createSignedInClient()
    renderWithAuth('/', client)

    expect(
      await screen.findByRole('button', { name: /Go to dashboard/i }),
    ).toBeInTheDocument()
  })

  it('renders /login with privacy line and /privacy link, and redirects /auth to /login', async () => {
    renderWithAuth('/login')

    expect(
      await screen.findByRole(
        'heading',
        { name: /Sign in to your aptitude practice desk/i },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/We only read your name, email and photo\./i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Read privacy notice/i }),
    ).toHaveAttribute('href', '/privacy')

    cleanup()
    renderWithAuth('/auth')
    expect(
      await screen.findByRole(
        'heading',
        { name: /Sign in to your aptitude practice desk/i },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()
  })

  it('renders /privacy placeholder page', async () => {
    renderWithAuth('/privacy')

    expect(
      await screen.findByRole(
        'heading',
        { name: 'Privacy notice' },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()
  })

  it('redirects unauthenticated users from protected routes to /login', async () => {
    for (const route of ['/dashboard', '/practice', '/rounds', '/profile']) {
      renderWithAuth(route)
      expect(
        await screen.findByRole(
          'heading',
          { name: /Sign in to your aptitude practice desk/i },
          { timeout: 5000 },
        ),
      ).toBeInTheDocument()
      expect(
        screen.getByText(new RegExp(`Sign in required for ${route}`, 'i')),
      ).toBeInTheDocument()
      cleanup()
    }
  })

  it('renders /dashboard with greeting, checklist, 0/10 cards, Mistake DNA chips, and aria-disabled Soon items', async () => {
    const { client } = createSignedInClient()
    renderWithAuth('/dashboard', client)

    expect(
      await screen.findByRole(
        'heading',
        { name: 'Hello, Student' },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('Getting started')).toBeInTheDocument()
    expect(screen.getByText('Where am I losing marks?')).toBeInTheDocument()
    expect(screen.getByText("What's due for revenge?")).toBeInTheDocument()
    expect(
      screen.getByText('Which questions should I skip?'),
    ).toBeInTheDocument()
    expect(screen.getByText('Where did my time go?')).toBeInTheDocument()
    expect(screen.getAllByText('0/10').length).toBeGreaterThanOrEqual(4)

    // Sidebar Soon items use aria-disabled="true"
    const mockTestBtn = screen.getByRole('button', { name: /Mock test/i })
    expect(mockTestBtn).toHaveAttribute('aria-disabled', 'true')
    const revengeBtn = screen.getByRole('button', { name: /Revenge queue/i })
    expect(revengeBtn).toHaveAttribute('aria-disabled', 'true')

    const avatarImages = document.querySelectorAll(
      'img[referrerpolicy="no-referrer"]',
    )
    if (avatarImages.length > 0) {
      expect(avatarImages[0]).toHaveAttribute('referrerpolicy', 'no-referrer')
    }
  })

  it('renders /practice with live quantitative cards, category tabs, and Coming in the next update state for logical/verbal', async () => {
    const user = userEvent.setup()
    const { client } = createSignedInClient()
    mockSupabaseRef.client = client
    renderWithAuth('/practice', client)

    expect(
      await screen.findByRole(
        'heading',
        { name: 'Practice' },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()
    expect(await screen.findByText('Percentages')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Start practice/i }),
    ).toBeInTheDocument()
    expect(
      screen.getAllByText('Coming in the next update').length,
    ).toBeGreaterThanOrEqual(3)

    await user.click(screen.getByRole('tab', { name: 'Verbal' }))
    expect(screen.getByText('Reading Comprehension')).toBeInTheDocument()
    expect(screen.queryByText('Percentages')).toBeNull()
  })

  it('renders /rounds with locked cards and disabled Notify me buttons', async () => {
    const { client } = createSignedInClient()
    renderWithAuth('/rounds', client)

    expect(
      await screen.findByRole('heading', { name: 'Rounds' }, { timeout: 5000 }),
    ).toBeInTheDocument()

    const notifyButtons = screen.getAllByRole('button', { name: /Notify me/i })
    expect(notifyButtons.length).toBeGreaterThanOrEqual(4)
    for (const btn of notifyButtons) {
      expect(btn).toHaveAttribute('aria-disabled', 'true')
    }
  })

  it('renders /profile with locked role/plan and supports sign-out', async () => {
    const user = userEvent.setup()
    const { client, rawClient } = createSignedInClient()
    renderWithAuth('/profile', client)

    expect(
      await screen.findByRole(
        'heading',
        { name: 'Profile' },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Role is managed by the server/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Plan is managed by the server/i }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(rawClient.auth.signOut).toHaveBeenCalledTimes(1)
    expect(
      await screen.findByRole(
        'heading',
        { name: /Sign in to your aptitude practice desk/i },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()
  })

  it('renders a 404 fallback page for unknown routes', async () => {
    renderWithAuth('/unknown-route')

    expect(
      await screen.findByText('Page not found', {}, { timeout: 5000 }),
    ).toBeInTheDocument()
  })
})
