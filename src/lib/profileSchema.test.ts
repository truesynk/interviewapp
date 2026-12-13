import { describe, expect, it } from 'vitest'
import { ALLOWED_TARGET_ROLES } from '@/config/brand'
import { validateProfileForm } from './profileSchema'

describe('profileFormSchema', () => {
  it('accepts valid profile values within bounds', () => {
    const res = validateProfileForm({
      name: '  Sandy Kumar  ',
      grad_year: '2027',
      target_role: ALLOWED_TARGET_ROLES[0],
    })

    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data).toEqual({
        name: 'Sandy Kumar',
        grad_year: 2027,
        target_role: ALLOWED_TARGET_ROLES[0],
      })
    }
  })

  it('rejects empty or overly long names', () => {
    const empty = validateProfileForm({
      name: '   ',
      grad_year: '2027',
      target_role: ALLOWED_TARGET_ROLES[0],
    })
    expect(empty.success).toBe(false)
    expect(empty.errors.name).toBeTruthy()

    const tooLong = validateProfileForm({
      name: 'a'.repeat(81),
      grad_year: '2027',
      target_role: ALLOWED_TARGET_ROLES[0],
    })
    expect(tooLong.success).toBe(false)
    expect(tooLong.errors.name).toMatch(/80/)
  })

  it('enforces graduation year range 2000 to 2100', () => {
    expect(
      validateProfileForm({
        name: 'Sandy',
        grad_year: '2000',
        target_role: ALLOWED_TARGET_ROLES[0],
      }).success,
    ).toBe(true)

    expect(
      validateProfileForm({
        name: 'Sandy',
        grad_year: '2100',
        target_role: ALLOWED_TARGET_ROLES[0],
      }).success,
    ).toBe(true)

    const tooLow = validateProfileForm({
      name: 'Sandy',
      grad_year: '1999',
      target_role: ALLOWED_TARGET_ROLES[0],
    })
    expect(tooLow.success).toBe(false)
    expect(tooLow.errors.grad_year).toBeTruthy()

    const tooHigh = validateProfileForm({
      name: 'Sandy',
      grad_year: '2101',
      target_role: ALLOWED_TARGET_ROLES[0],
    })
    expect(tooHigh.success).toBe(false)
    expect(tooHigh.errors.grad_year).toBeTruthy()
  })

  it('rejects target roles outside the allow-list', () => {
    const invalidRole = validateProfileForm({
      name: 'Sandy',
      grad_year: '2027',
      target_role: 'CEO',
    })
    expect(invalidRole.success).toBe(false)
    expect(invalidRole.errors.target_role).toBeTruthy()
  })
})
