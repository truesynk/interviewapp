import { z } from 'zod'
import { ALLOWED_TARGET_ROLES } from '@/config/brand'

export const profileFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Please enter your name.')
    .max(80, 'Name must be 80 characters or fewer.'),
  grad_year: z
    .string()
    .trim()
    .min(1, 'Please enter your graduation year.')
    .refine((value) => /^\d{4}$/.test(value), {
      message: 'Enter a 4-digit graduation year (e.g. 2027).',
    })
    .transform((value) => Number(value))
    .refine((year) => Number.isInteger(year) && year >= 2000 && year <= 2100, {
      message: 'Graduation year must be between 2000 and 2100.',
    }),
  target_role: z.enum(ALLOWED_TARGET_ROLES, {
    error: 'Please choose a target role from the list.',
  }),
})

export type ProfileFormValues = z.infer<typeof profileFormSchema>
export type ProfileFieldName = 'name' | 'grad_year' | 'target_role'

export interface ProfileFieldErrors {
  name?: string
  grad_year?: string
  target_role?: string
}

export function validateProfileForm(raw: {
  name: string
  grad_year: string
  target_role: string
}):
  | { success: true; data: ProfileFormValues; errors: ProfileFieldErrors }
  | { success: false; errors: ProfileFieldErrors } {
  const parsed = profileFormSchema.safeParse(raw)
  if (parsed.success) {
    return { success: true, data: parsed.data, errors: {} }
  }

  const errors: ProfileFieldErrors = {}
  for (const issue of parsed.error.issues) {
    const field = issue.path[0]
    if (
      (field === 'name' || field === 'grad_year' || field === 'target_role') &&
      !errors[field]
    ) {
      errors[field] = issue.message
    }
  }
  return { success: false, errors }
}
