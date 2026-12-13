import { afterEach, describe, expect, it, vi } from 'vitest'
import { logAuthDevError, mapSupabaseError } from './authErrors'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('mapSupabaseError', () => {
  it('hides raw Postgres relation/schema errors behind a friendly profile message', () => {
    const mapped = mapSupabaseError(
      {
        code: '42P01',
        message: 'relation "public.profiles" does not exist',
        details: 'schema public',
      },
      'profile_load',
    )

    expect(mapped).toBe("We couldn't load your profile right now. Please try again.")
    expect(mapped).not.toMatch(/relation|public\.profiles|42P01|schema/i)
  })

  it('maps missing profile row and PGRST116 to a clear missing-profile message', () => {
    expect(mapSupabaseError(null, 'profile_missing')).toBe(
      "We couldn't load your profile. Please try again in a moment.",
    )
    expect(
      mapSupabaseError({ code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' }, 'profile_load'),
    ).toBe("We couldn't load your profile. Please try again in a moment.")
  })

  it('maps fetch TypeError and network strings to a friendly connectivity message', () => {
    const fetchErr = new TypeError('Failed to fetch')
    expect(mapSupabaseError(fetchErr, 'session')).toBe(
      'Unable to reach the server. Check your internet connection and try again.',
    )

    const timeoutErr = { message: 'Request timed out while contacting supabase.co' }
    expect(mapSupabaseError(timeoutErr, 'profile_load')).toBe(
      'Unable to reach the server. Check your internet connection and try again.',
    )
  })

  it('maps rate-limit and expired-session responses safely', () => {
    expect(mapSupabaseError({ status: 429, message: 'Too many requests' }, 'signin')).toBe(
      'Too many attempts right now. Please wait a moment and try again.',
    )
    expect(mapSupabaseError({ status: 401, code: 'bad_jwt' }, 'session')).toBe(
      'Your session has expired. Please sign in again.',
    )
  })

  it('maps profile update permission and constraint errors without leaking SQL details', () => {
    const permissionMsg = mapSupabaseError(
      { code: '42501', message: 'permission denied for table profiles' },
      'profile_update',
    )
    expect(permissionMsg).toBe("You don't have permission to update those fields.")
    expect(permissionMsg).not.toMatch(/42501|table|profiles/i)

    const checkMsg = mapSupabaseError(
      { code: '23514', message: 'new row violates check constraint "profiles_grad_year_check"' },
      'profile_update',
    )
    expect(checkMsg).toBe(
      'Some profile details look invalid. Please check your entries and try again.',
    )
    expect(checkMsg).not.toMatch(/23514|constraint|grad_year/i)
  })

  it('maps OAuth callback cancellation and hides raw trigger/database callback errors', () => {
    expect(
      mapSupabaseError(
        { code: 'access_denied', description: 'User cancelled' },
        'oauth_callback',
      ),
    ).toBe("Google sign-in was cancelled. You can try again whenever you're ready.")

    const dbCallback = mapSupabaseError(
      { code: 'server_error', description: 'Database error saving new user' },
      'oauth_callback',
    )
    expect(dbCallback).toBe("We couldn't complete Google sign-in. Please try again.")
    expect(dbCallback).not.toMatch(/database/i)
  })
})

describe('logAuthDevError', () => {
  it('logs technical details via console.error only in development builds', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const technicalError = new Error('relation "public.profiles" does not exist')

    logAuthDevError('profile_load', technicalError, false)
    expect(spy).not.toHaveBeenCalled()

    logAuthDevError('profile_load', technicalError, true)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith('[Auth:profile_load]', technicalError)
  })
})
