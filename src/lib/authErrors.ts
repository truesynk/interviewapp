export type AuthErrorContext =
  | 'session'
  | 'signin'
  | 'signout'
  | 'profile_load'
  | 'profile_missing'
  | 'profile_update'
  | 'oauth_callback'

interface ErrorLike {
  code?: unknown
  message?: unknown
  description?: unknown
  status?: unknown
}

const NETWORK_ERROR_PATTERN =
  /failed to fetch|networkerror|network request failed|network error|load failed|err_network|timeout|timed out|abort|econnrefused|fetch failed|offline/i

const SESSION_EXPIRED_CODES = new Set([
  'bad_jwt',
  'session_not_found',
  'refresh_token_not_found',
  'invalid_jwt',
])

const VALIDATION_PG_CODES = new Set(['23514', '22P02', '23502', '23503'])

function getErrorShape(error: unknown): {
  code: string | undefined
  message: string | undefined
  status: number | undefined
} {
  if (error instanceof Error) {
    const maybeShape = error as Error & ErrorLike
    return {
      code: typeof maybeShape.code === 'string' ? maybeShape.code : undefined,
      message: error.message,
      status:
        typeof maybeShape.status === 'number' ? maybeShape.status : undefined,
    }
  }

  if (typeof error === 'object' && error !== null) {
    const shape = error as ErrorLike
    const rawMessage =
      typeof shape.message === 'string'
        ? shape.message
        : typeof shape.description === 'string'
          ? shape.description
          : undefined
    return {
      code: typeof shape.code === 'string' ? shape.code : undefined,
      message: rawMessage,
      status: typeof shape.status === 'number' ? shape.status : undefined,
    }
  }

  if (typeof error === 'string') {
    return { code: undefined, message: error, status: undefined }
  }

  return { code: undefined, message: undefined, status: undefined }
}

function isNetworkFailure(error: unknown, message?: string, status?: number): boolean {
  if (error instanceof TypeError) return true
  if (status === 0) return true
  return typeof message === 'string' && NETWORK_ERROR_PATTERN.test(message)
}

/**
 * Logs technical Supabase/network errors strictly in development builds.
 */
export function logAuthDevError(
  context: AuthErrorContext,
  error: unknown,
  isDev: boolean = import.meta.env.DEV,
): void {
  if (!isDev) return
  console.error(`[Auth:${context}]`, error)
}

/**
 * Maps Supabase, Postgres, OAuth, and network errors to user-friendly messages.
 * Never returns raw database, schema, table, column, or internal error strings.
 */
export function mapSupabaseError(
  error: unknown,
  context: AuthErrorContext,
): string {
  const { code, message, status } = getErrorShape(error)

  if (context === 'profile_missing' || code === 'PGRST116') {
    return "We couldn't load your profile. Please try again in a moment."
  }

  if (isNetworkFailure(error, message, status)) {
    return 'Unable to reach the server. Check your internet connection and try again.'
  }

  if (
    status === 429 ||
    code === 'over_request_rate_limit' ||
    code === 'over_email_send_rate_limit'
  ) {
    return 'Too many attempts right now. Please wait a moment and try again.'
  }

  if (status === 401 || (code !== undefined && SESSION_EXPIRED_CODES.has(code))) {
    return 'Your session has expired. Please sign in again.'
  }

  switch (context) {
    case 'oauth_callback': {
      if (
        code === 'access_denied' ||
        (typeof message === 'string' && /cancel|denied/i.test(message))
      ) {
        return "Google sign-in was cancelled. You can try again whenever you're ready."
      }
      return "We couldn't complete Google sign-in. Please try again."
    }
    case 'profile_load':
      return "We couldn't load your profile right now. Please try again."
    case 'profile_update':
      if (code === '42501') {
        return "You don't have permission to update those fields."
      }
      if (code !== undefined && VALIDATION_PG_CODES.has(code)) {
        return 'Some profile details look invalid. Please check your entries and try again.'
      }
      return "We couldn't save your profile changes right now. Please try again."
    case 'signin':
      return "We couldn't start Google sign-in right now. Please try again."
    case 'signout':
      return "We couldn't sign you out cleanly. Please try again."
    case 'session':
      return "We couldn't verify your sign-in status. Please try again."
  }
}
