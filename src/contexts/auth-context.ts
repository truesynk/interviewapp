import { createContext, useContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import type { Profile, ProfileUpdate } from '@/types/database'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error'

export interface AuthActionResult {
  error: string | null
}

export interface AuthContextValue {
  status: AuthStatus
  session: Session | null
  user: User | null
  profile: Profile | null
  isProfileLoading: boolean
  profileError: string | null
  authError: string | null
  isSigningIn: boolean
  isSigningOut: boolean
  isSupabaseConfigured: boolean
  supabaseConfigError: string | null
  signInWithGoogle: (nextPath?: string) => Promise<AuthActionResult>
  signOut: () => Promise<AuthActionResult>
  refreshProfile: () => Promise<void>
  updateProfile: (updates: ProfileUpdate) => Promise<AuthActionResult>
  retryAuth: () => Promise<void>
  clearAuthError: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export const POST_LOGIN_REDIRECT_KEY = 'aptitude_post_login_redirect'

export function sanitizeInternalPath(path: string | null | undefined): string | null {
  if (!path || !path.startsWith('/') || path.startsWith('//')) {
    return null
  }
  return path
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.')
  }
  return ctx
}
