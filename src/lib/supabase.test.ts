import { describe, expect, it } from 'vitest'
import { createSupabaseClient, getSupabaseEnvConfig } from './supabase'

describe('Supabase client configuration', () => {
  it('returns unconfigured and null client when env variables are missing', () => {
    const config = getSupabaseEnvConfig({})

    expect(config.isConfigured).toBe(false)
    expect(config.missingVars).toEqual([
      'VITE_SUPABASE_URL',
      'VITE_SUPABASE_PUBLISHABLE_KEY',
    ])
    expect(createSupabaseClient({})).toBeNull()
  })

  it('rejects unedited template placeholder values', () => {
    const env = {
      VITE_SUPABASE_URL: 'https://your-project-id.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_your_key_here',
    }

    const config = getSupabaseEnvConfig(env)

    expect(config.isConfigured).toBe(false)
    expect(createSupabaseClient(env)).toBeNull()
  })

  it('rejects secret keys in frontend environment variables', () => {
    const env = {
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_never_use_in_browser',
    }

    const config = getSupabaseEnvConfig(env)

    expect(config.isConfigured).toBe(false)
    expect(config.configError).toMatch(/Secret Supabase keys/i)
    expect(createSupabaseClient(env)).toBeNull()
  })

  it('rejects invalid Supabase URLs', () => {
    const env = {
      VITE_SUPABASE_URL: 'not-a-valid-url',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_valid_test_key',
    }

    const config = getSupabaseEnvConfig(env)

    expect(config.isConfigured).toBe(false)
    expect(config.configError).toMatch(/valid URL/i)
    expect(createSupabaseClient(env)).toBeNull()
  })

  it('creates a Supabase client when valid URL and publishable key are set', () => {
    const env = {
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_valid_test_key',
    }

    const config = getSupabaseEnvConfig(env)
    const client = createSupabaseClient(env)

    expect(config.isConfigured).toBe(true)
    expect(config.configError).toBeNull()
    expect(config.publishableKey).toBe('sb_publishable_valid_test_key')
    expect(client).not.toBeNull()
  })
})
