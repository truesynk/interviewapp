import { describe, expect, it } from 'vitest'
import { sanitizeInternalPath } from './auth-context'

describe('sanitizeInternalPath', () => {
  it('allows valid same-origin relative paths', () => {
    expect(sanitizeInternalPath('/')).toBe('/')
    expect(sanitizeInternalPath('/dashboard')).toBe('/dashboard')
    expect(sanitizeInternalPath('/practice?tab=quant')).toBe('/practice?tab=quant')
    expect(sanitizeInternalPath('/profile')).toBe('/profile')
  })

  it('rejects external URLs, protocol-relative URLs, and invalid strings', () => {
    expect(sanitizeInternalPath('https://evil.example.com/phish')).toBeNull()
    expect(sanitizeInternalPath('http://localhost:5173/dashboard')).toBeNull()
    expect(sanitizeInternalPath('//evil.example.com/dashboard')).toBeNull()
    expect(sanitizeInternalPath('javascript:alert(1)')).toBeNull()
    expect(sanitizeInternalPath('dashboard')).toBeNull()
    expect(sanitizeInternalPath('')).toBeNull()
    expect(sanitizeInternalPath(null)).toBeNull()
    expect(sanitizeInternalPath(undefined)).toBeNull()
  })
})
