import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '@/App'
import { ALLOWED_TARGET_ROLES } from '@/config/brand'
import { AuthProvider } from '@/contexts/AuthContext'
import type { Profile } from '@/types/database'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  window.sessionStorage.clear()
  window.history.replaceState(null, '', '/')
})

const BASE_PROFILE: Profile = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Sandy',
  role: 'student',
  plan: 'free',
  grad_year: 2026,
  target_role: ALLOWED_TARGET_ROLES[0],
  org_id: null,
  created_at: '2026-12-13T00:00:00Z',
  updated_at: '2026-12-13T00:00:00Z',
}

function renderApp(initialRoute: string, client: SupabaseClient) {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthProvider client={client}>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('AuthContext, Google login, loading/error states, and profile updates', { timeout: 15_000 }, () => {
  it('shows a loading state on protected routes while session check is pending', async () => {
    const pendingClient = {
      auth: {
        getSession: vi.fn(() => new Promise(() => {})),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
      },
    } as unknown as SupabaseClient

    renderApp('/dashboard', pendingClient)

    expect(await screen.findByText('Checking your session')).toBeInTheDocument()
    expect(
      screen.getByText(/Verifying your Google sign-in status/i),
    ).toBeInTheDocument()
  })

  it('maps session verification errors safely without exposing raw error text', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const failingClient = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: { session: null },
          error: { message: 'Session network timeout at internal.supabase.co' },
        }),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
      },
    } as unknown as SupabaseClient

    renderApp('/dashboard', failingClient)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Could not verify session')
    expect(alert).toHaveTextContent(/Unable to reach the server/i)
    expect(alert).not.toHaveTextContent('internal.supabase.co')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    expect(consoleSpy).toHaveBeenCalled()
  })

  it('initiates Google OAuth sign-in and maps OAuth errors safely', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = userEvent.setup()
    const signInWithOAuth = vi.fn().mockResolvedValue({
      error: { message: 'Unsupported provider: google provider is not enabled' },
    })

    const client = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: { session: null },
          error: null,
        }),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
        signInWithOAuth,
      },
    } as unknown as SupabaseClient

    renderApp('/login', client)

    const loginBtn = await screen.findByRole('button', {
      name: 'Continue with Google',
    })
    expect(loginBtn).toBeEnabled()

    await user.click(loginBtn)

    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/login` },
    })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(
      /We couldn't start Google sign-in right now/i,
    )
    expect(alert).not.toHaveTextContent('Unsupported provider')
    expect(consoleSpy).toHaveBeenCalled()
  })

  it('maps OAuth callback URL errors to a friendly message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    window.history.replaceState(
      null,
      '',
      '/login?error=access_denied&error_description=Raw+provider+error+detail',
    )

    const client = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: { session: null },
          error: null,
        }),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
      },
    } as unknown as SupabaseClient

    renderApp('/login', client)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/Google sign-in was cancelled/i)
    expect(alert).not.toHaveTextContent('Raw provider error detail')
  })

  it('shows "We couldn\'t load your profile" when profile row is missing and supports Retry', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = userEvent.setup()
    const maybeSingleMock = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: BASE_PROFILE, error: null })

    const session = {
      user: { id: BASE_PROFILE.id, email: 'sandy@example.com', user_metadata: {} },
    } as unknown as Session

    const client = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: { session },
          error: null,
        }),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
      },
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: maybeSingleMock,
          })),
        })),
      })),
    } as unknown as SupabaseClient

    renderApp('/dashboard', client)

    const alert = await screen.findByRole('alert', {}, { timeout: 5000 })
    expect(alert).toHaveTextContent(/We couldn't load your profile/i)
    expect(alert).not.toHaveTextContent(/migration|table|database|schema/i)

    const retryBtn = screen.getByRole('button', {
      name: 'Retry loading profile',
    })
    await user.click(retryBtn)

    expect(maybeSingleMock).toHaveBeenCalledTimes(2)
    expect(
      await screen.findByRole('heading', { name: 'Hello, Sandy' }, { timeout: 5000 }),
    ).toBeInTheDocument()
    expect(consoleSpy).toHaveBeenCalled()
  })

  it('never exposes raw database or schema errors when loading profile fails', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const session = {
      user: { id: BASE_PROFILE.id, email: 'sandy@example.com', user_metadata: {} },
    } as unknown as Session

    const client = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: { session },
          error: null,
        }),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
      },
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: null,
              error: {
                code: '42P01',
                message: 'relation "public.profiles" does not exist',
              },
            }),
          })),
        })),
      })),
    } as unknown as SupabaseClient

    renderApp('/dashboard', client)

    const alert = await screen.findByRole('alert', {}, { timeout: 5000 })
    expect(alert).toHaveTextContent(/We couldn't load your profile right now/i)
    expect(alert).not.toHaveTextContent(/relation|public\.profiles|42P01/i)
    expect(
      screen.getByRole('button', { name: 'Retry loading profile' }),
    ).toBeInTheDocument()
    expect(consoleSpy).toHaveBeenCalled()
  })

  it('shows a friendly error alert when sign-out fails from Profile page', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = userEvent.setup()
    const session = {
      user: { id: BASE_PROFILE.id, email: 'sandy@example.com', user_metadata: {} },
    } as unknown as Session

    const client = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: { session },
          error: null,
        }),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
        signOut: vi.fn().mockResolvedValue({
          error: { message: 'Sign out failed due to network error' },
        }),
      },
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: BASE_PROFILE,
              error: null,
            }),
          })),
        })),
      })),
    } as unknown as SupabaseClient

    renderApp('/profile', client)

    await user.click(
      await screen.findByRole('button', { name: 'Sign out' }, { timeout: 5000 }),
    )

    const alert = await screen.findByRole('alert', {}, { timeout: 5000 })
    expect(alert).toHaveTextContent(/Unable to reach the server/i)
    expect(alert).not.toHaveTextContent('Sign out failed due to network error')
    expect(consoleSpy).toHaveBeenCalled()
  })

  it('validates with Zod and updates only editable profile columns (never role or plan)', async () => {
    const user = userEvent.setup()
    const updateMock = vi.fn((payload: Record<string, unknown>) => ({
      eq: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn().mockResolvedValue({
            data: {
              ...BASE_PROFILE,
              ...payload,
            },
            error: null,
          }),
        })),
      })),
    }))

    const session = {
      user: { id: BASE_PROFILE.id, email: 'sandy@example.com', user_metadata: {} },
    } as unknown as Session

    const client = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: { session },
          error: null,
        }),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
      },
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: BASE_PROFILE,
              error: null,
            }),
          })),
        })),
        update: updateMock,
      })),
    } as unknown as SupabaseClient

    renderApp('/profile', client)

    const nameInput = await screen.findByLabelText(
      'Full name',
      {},
      { timeout: 5000 },
    )
    await user.clear(nameInput)
    await user.tab()
    expect(await screen.findByText('Please enter your name.')).toBeInTheDocument()

    await user.type(nameInput, 'Sandy Updated')
    await user.click(screen.getByRole('button', { name: 'Save profile' }))

    expect(updateMock).toHaveBeenCalledTimes(1)
    const sentPayload = updateMock.mock.calls[0][0]
    expect(sentPayload).toEqual({
      name: 'Sandy Updated',
      grad_year: 2026,
      target_role: ALLOWED_TARGET_ROLES[0],
    })
    expect(sentPayload).not.toHaveProperty('role')
    expect(sentPayload).not.toHaveProperty('plan')
    expect(sentPayload).not.toHaveProperty('org_id')

    expect(await screen.findByText('Profile saved.')).toBeInTheDocument()
  })
})
