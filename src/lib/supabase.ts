import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const PLACEHOLDER_URL = 'https://your-project-id.supabase.co'
const PLACEHOLDER_KEY = 'sb_publishable_your_key_here'

export interface SupabaseEnvConfig {
  url: string | undefined
  publishableKey: string | undefined
  isConfigured: boolean
  missingVars: string[]
  configError: string | null
}

/**
 * Reads and validates public Supabase configuration from Vite environment variables.
 * Rejects unedited template placeholders and secret keys (`sb_secret_...`).
 */
export function getSupabaseEnvConfig(
  env: Record<string, string | undefined> = import.meta.env,
): SupabaseEnvConfig {
  const rawUrl = env.VITE_SUPABASE_URL?.trim() || undefined
  const rawKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || undefined

  const url = rawUrl && rawUrl !== PLACEHOLDER_URL ? rawUrl : undefined
  const publishableKey =
    rawKey && rawKey !== PLACEHOLDER_KEY ? rawKey : undefined

  const missingVars: string[] = []
  if (!url) missingVars.push('VITE_SUPABASE_URL')
  if (!publishableKey) missingVars.push('VITE_SUPABASE_PUBLISHABLE_KEY')

  if (publishableKey?.startsWith('sb_secret_')) {
    return {
      url,
      publishableKey: undefined,
      isConfigured: false,
      missingVars,
      configError:
        'Secret Supabase keys must never be used in frontend VITE_ variables. Use VITE_SUPABASE_PUBLISHABLE_KEY (sb_publishable_...).',
    }
  }

  if (!url || !publishableKey) {
    return {
      url,
      publishableKey,
      isConfigured: false,
      missingVars,
      configError: `Missing Supabase environment configuration: ${missingVars.join(', ')}.`,
    }
  }

  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        url: undefined,
        publishableKey,
        isConfigured: false,
        missingVars: ['VITE_SUPABASE_URL'],
        configError: 'VITE_SUPABASE_URL must be an http or https URL.',
      }
    }
  } catch {
    return {
      url: undefined,
      publishableKey,
      isConfigured: false,
      missingVars: ['VITE_SUPABASE_URL'],
      configError: 'VITE_SUPABASE_URL is not a valid URL.',
    }
  }

  return {
    url,
    publishableKey,
    isConfigured: true,
    missingVars: [],
    configError: null,
  }
}

/**
 * Creates a Supabase browser client using public keys, or returns `null` when
 * `.env.local` is not configured yet so the UI can render a helpful setup state.
 */
export function createSupabaseClient(
  env: Record<string, string | undefined> = import.meta.env,
): SupabaseClient | null {
  const config = getSupabaseEnvConfig(env)
  if (!config.isConfigured || !config.url || !config.publishableKey) {
    return null
  }
  return createClient(config.url, config.publishableKey)
}

export const supabaseEnv = getSupabaseEnvConfig()
export const supabase = createSupabaseClient()
