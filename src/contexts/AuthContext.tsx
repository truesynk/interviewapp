import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import {
  AuthContext,
  POST_LOGIN_REDIRECT_KEY,
  sanitizeInternalPath,
  type AuthActionResult,
  type AuthContextValue,
  type AuthStatus,
} from '@/contexts/auth-context'
import { logAuthDevError, mapSupabaseError } from '@/lib/authErrors'
import { supabase as defaultSupabase, supabaseEnv } from '@/lib/supabase'
import type { Profile, ProfileUpdate } from '@/types/database'

const PROFILE_COLUMNS =
  'id, name, role, plan, grad_year, target_role, org_id, created_at, updated_at'

function extractOAuthErrorFromUrl(): string | null {
  if (typeof window === 'undefined') return null

  const searchParams = new URLSearchParams(window.location.search)
  const hashRaw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash
  const hashParams = new URLSearchParams(hashRaw)

  const errorDescription =
    searchParams.get('error_description') ??
    hashParams.get('error_description')
  const errorCode = searchParams.get('error') ?? hashParams.get('error')

  if (!errorDescription && !errorCode) {
    return null
  }

  const rawError = { code: errorCode, description: errorDescription }
  logAuthDevError('oauth_callback', rawError)
  return mapSupabaseError(rawError, 'oauth_callback')
}

interface AuthProviderProps {
  children: ReactNode
  client?: SupabaseClient | null
}

export function AuthProvider({
  children,
  client = defaultSupabase,
}: AuthProviderProps) {
  const [status, setStatus] = useState<AuthStatus>(() =>
    client ? 'loading' : 'unauthenticated',
  )
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [isProfileLoading, setIsProfileLoading] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [authError, setAuthError] = useState<string | null>(() =>
    extractOAuthErrorFromUrl(),
  )
  const [isSigningIn, setIsSigningIn] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)

  const isSupabaseConfigured =
    client !== defaultSupabase ? client !== null : supabaseEnv.isConfigured
  const supabaseConfigError =
    client !== defaultSupabase
      ? client === null
        ? supabaseEnv.configError
        : null
      : supabaseEnv.configError

  const loadProfile = useCallback(
    async (userId: string) => {
      if (!client) return

      setIsProfileLoading(true)
      setProfileError(null)

      try {
        const { data, error } = await client
          .from('profiles')
          .select(PROFILE_COLUMNS)
          .eq('id', userId)
          .maybeSingle()

        if (error) {
          logAuthDevError('profile_load', error)
          setProfile(null)
          setProfileError(mapSupabaseError(error, 'profile_load'))
          setIsProfileLoading(false)
          return
        }

        if (!data) {
          logAuthDevError(
            'profile_missing',
            new Error(`Missing profile row for user ${userId}`),
          )
          setProfile(null)
          setProfileError(mapSupabaseError(null, 'profile_missing'))
          setIsProfileLoading(false)
          return
        }

        setProfile(data as Profile)
        setIsProfileLoading(false)
      } catch (err) {
        logAuthDevError('profile_load', err)
        setProfile(null)
        setProfileError(mapSupabaseError(err, 'profile_load'))
        setIsProfileLoading(false)
      }
    },
    [client],
  )

  const syncSessionFromClient = useCallback(async () => {
    if (!client) return

    try {
      const { data, error } = await client.auth.getSession()
      if (error) {
        logAuthDevError('session', error)
        setSession(null)
        setProfile(null)
        setAuthError(mapSupabaseError(error, 'session'))
        setStatus('error')
        return
      }

      const activeSession = data.session
      setSession(activeSession)
      if (activeSession?.user) {
        setStatus('authenticated')
        await loadProfile(activeSession.user.id)
      } else {
        setProfile(null)
        setStatus('unauthenticated')
      }
    } catch (err) {
      logAuthDevError('session', err)
      setSession(null)
      setProfile(null)
      setAuthError(mapSupabaseError(err, 'session'))
      setStatus('error')
    }
  }, [client, loadProfile])

  const retryAuth = useCallback(async () => {
    if (!client) {
      setSession(null)
      setProfile(null)
      setStatus('unauthenticated')
      return
    }

    setStatus('loading')
    setAuthError(extractOAuthErrorFromUrl())
    await syncSessionFromClient()
  }, [client, syncSessionFromClient])

  useEffect(() => {
    if (!client) {
      return undefined
    }

    let active = true

    void (async () => {
      try {
        const { data, error } = await client.auth.getSession()
        if (!active) return

        if (error) {
          logAuthDevError('session', error)
          setSession(null)
          setProfile(null)
          setAuthError(mapSupabaseError(error, 'session'))
          setStatus('error')
          return
        }

        const activeSession = data.session
        setSession(activeSession)
        if (activeSession?.user) {
          setStatus('authenticated')
          await loadProfile(activeSession.user.id)
        } else {
          setProfile(null)
          setStatus('unauthenticated')
        }
      } catch (err) {
        if (!active) return
        logAuthDevError('session', err)
        setSession(null)
        setProfile(null)
        setAuthError(mapSupabaseError(err, 'session'))
        setStatus('error')
      }
    })()

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return

      setSession(nextSession)
      setIsSigningIn(false)

      if (nextSession?.user) {
        setStatus('authenticated')
        setAuthError(null)
        void loadProfile(nextSession.user.id)
      } else {
        setProfile(null)
        setProfileError(null)
        setIsProfileLoading(false)
        setStatus('unauthenticated')
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [client, loadProfile])

  const signInWithGoogle = useCallback(
    async (nextPath?: string): Promise<AuthActionResult> => {
      if (!client) {
        logAuthDevError('signin', supabaseConfigError ?? 'Client not initialized')
        const message =
          'Sign-in is unavailable right now. Please check your configuration and try again.'
        setAuthError(message)
        return { error: message }
      }

      setIsSigningIn(true)
      setAuthError(null)

      const safeNext = sanitizeInternalPath(nextPath)
      if (typeof window !== 'undefined') {
        if (safeNext && safeNext !== '/login') {
          window.sessionStorage.setItem(POST_LOGIN_REDIRECT_KEY, safeNext)
        } else {
          window.sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY)
        }
      }

      const redirectTo =
        typeof window !== 'undefined'
          ? `${window.location.origin}/login`
          : undefined

      try {
        const { error } = await client.auth.signInWithOAuth({
          provider: 'google',
          options: redirectTo ? { redirectTo } : undefined,
        })

        if (error) {
          logAuthDevError('signin', error)
          const friendly = mapSupabaseError(error, 'signin')
          setAuthError(friendly)
          setIsSigningIn(false)
          return { error: friendly }
        }

        return { error: null }
      } catch (err) {
        logAuthDevError('signin', err)
        const friendly = mapSupabaseError(err, 'signin')
        setAuthError(friendly)
        setIsSigningIn(false)
        return { error: friendly }
      }
    },
    [client, supabaseConfigError],
  )

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    if (!client) {
      setSession(null)
      setProfile(null)
      setStatus('unauthenticated')
      return { error: null }
    }

    setIsSigningOut(true)
    setAuthError(null)

    try {
      const { error } = await client.auth.signOut()
      if (error) {
        logAuthDevError('signout', error)
        const friendly = mapSupabaseError(error, 'signout')
        setAuthError(friendly)
        setIsSigningOut(false)
        return { error: friendly }
      }

      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY)
      }

      setSession(null)
      setProfile(null)
      setProfileError(null)
      setStatus('unauthenticated')
      setIsSigningOut(false)
      return { error: null }
    } catch (err) {
      logAuthDevError('signout', err)
      const friendly = mapSupabaseError(err, 'signout')
      setAuthError(friendly)
      setIsSigningOut(false)
      return { error: friendly }
    }
  }, [client])

  const refreshProfile = useCallback(async () => {
    if (!session?.user) return
    await loadProfile(session.user.id)
  }, [loadProfile, session])

  const updateProfile = useCallback(
    async (updates: ProfileUpdate): Promise<AuthActionResult> => {
      if (!client || !session?.user) {
        return { error: 'You must be signed in to update your profile.' }
      }

      // Explicitly pick only student-editable columns; never send role, plan, or org_id.
      const safePayload: ProfileUpdate = {}
      if ('name' in updates) safePayload.name = updates.name ?? null
      if ('grad_year' in updates)
        safePayload.grad_year = updates.grad_year ?? null
      if ('target_role' in updates)
        safePayload.target_role = updates.target_role ?? null

      try {
        const { data, error } = await client
          .from('profiles')
          .update(safePayload)
          .eq('id', session.user.id)
          .select(PROFILE_COLUMNS)
          .single()

        if (error) {
          logAuthDevError('profile_update', error)
          return { error: mapSupabaseError(error, 'profile_update') }
        }

        setProfile(data as Profile)
        setProfileError(null)
        return { error: null }
      } catch (err) {
        logAuthDevError('profile_update', err)
        return { error: mapSupabaseError(err, 'profile_update') }
      }
    },
    [client, session],
  )

  const clearAuthError = useCallback(() => {
    setAuthError(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      user: session?.user ?? null,
      profile,
      isProfileLoading,
      profileError,
      authError,
      isSigningIn,
      isSigningOut,
      isSupabaseConfigured,
      supabaseConfigError,
      signInWithGoogle,
      signOut,
      refreshProfile,
      updateProfile,
      retryAuth,
      clearAuthError,
    }),
    [
      authError,
      clearAuthError,
      isProfileLoading,
      isSigningIn,
      isSigningOut,
      isSupabaseConfigured,
      profile,
      profileError,
      refreshProfile,
      retryAuth,
      session,
      signInWithGoogle,
      signOut,
      status,
      supabaseConfigError,
      updateProfile,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
