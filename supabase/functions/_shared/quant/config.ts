import type { Difficulty } from './types.ts'

export interface DifficultyConfig {
  label: string
  seconds: number
  steps: number
  description: string
  /** Base magnitude bounds (integers) used across quant generators. */
  baseMin: number
  baseMax: number
  moneyBaseMin: number
  moneyBaseMax: number
  smallCountMin: number
  smallCountMax: number
}

export const DIFFICULTY_CONFIG: Readonly<Record<Difficulty, DifficultyConfig>> = {
  easy: {
    label: 'Easy',
    seconds: 45,
    steps: 1,
    description: 'Single-step direct computation with compact clean integers.',
    baseMin: 10,
    baseMax: 120,
    moneyBaseMin: 400,
    moneyBaseMax: 4000,
    smallCountMin: 4,
    smallCountMax: 10,
  },
  medium: {
    label: 'Medium',
    seconds: 60,
    steps: 2,
    description: 'Two-step or reverse problems requiring base/unit awareness.',
    baseMin: 20,
    baseMax: 300,
    moneyBaseMin: 1000,
    moneyBaseMax: 12000,
    smallCountMin: 6,
    smallCountMax: 18,
  },
  hard: {
    label: 'Hard',
    seconds: 90,
    steps: 3,
    description: 'Multi-step scenarios combining ratios, rates, successive changes, or remainders.',
    baseMin: 40,
    baseMax: 600,
    moneyBaseMin: 2000,
    moneyBaseMax: 25000,
    smallCountMin: 8,
    smallCountMax: 24,
  },
} as const

export const OPTION_IDS = ['a', 'b', 'c', 'd'] as const
export const MAX_RATE_LIMIT_PER_MINUTE = 20
export const RATE_LIMIT_WINDOW_SECONDS = 60
export const MAX_REQUEST_BODY_BYTES = 1024
export const MAX_DUPLICATE_RETRY_ATTEMPTS = 5
export const DEFAULT_ALLOWED_ORIGINS = ['http://localhost:5173'] as const
