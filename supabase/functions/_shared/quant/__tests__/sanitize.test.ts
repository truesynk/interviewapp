// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { computeQuestionHash } from '../hash.ts'
import { generateQuantQuestion } from '../registry.ts'
import { buildStoredQuestionBundle, toPublicQuestionPayload } from '../sanitize.ts'

const ALLOWED_PUBLIC_KEYS = [
  'difficulty',
  'options',
  'questionId',
  'seconds',
  'stem',
  'topicSlug',
  'versionId',
] as const

const FORBIDDEN_KEYS = [
  'correct',
  'correctOptionId',
  'correctValue',
  'explanation',
  'mistake_tags',
  'mistakeTags',
  'seed',
  'generatorSeed',
  'hash',
  'crossCheck',
] as const

describe('Public payload whitelist & canonical hashing', () => {
  it('enforces the exact public payload key whitelist and strips any extra fields', () => {
    const internal = generateQuantQuestion('percentages', 'medium', 12345)
    const bundle = buildStoredQuestionBundle(internal)

    const taintedSource = {
      questionId: 'q-1',
      versionId: 'v-1',
      topicSlug: bundle.topicSlug,
      difficulty: bundle.difficulty,
      seconds: bundle.seconds,
      stem: bundle.stem,
      options: bundle.options.map((o) => ({
        ...o,
        isCorrect: o.id === bundle.correctOptionId,
        mistake_tag: bundle.mistakeTags[o.id] ?? null,
      })),
      correct: { option_id: bundle.correctOptionId, value: bundle.correctValue },
      explanation: bundle.explanation,
      mistake_tags: bundle.mistakeTags,
      seed: bundle.seed,
      hash: bundle.hash,
    }

    const payload = toPublicQuestionPayload(taintedSource)
    expect(Object.keys(payload).sort()).toEqual([...ALLOWED_PUBLIC_KEYS])

    for (const option of payload.options) {
      expect(Object.keys(option).sort()).toEqual(['id', 'text'])
    }

    const serialized = JSON.stringify(payload)
    for (const forbidden of FORBIDDEN_KEYS) {
      expect(serialized).not.toContain(`"${forbidden}"`)
    }
  })

  it('produces identical hashes regardless of option shuffling or whitespace casing', () => {
    const h1 = computeQuestionHash({
      topicSlug: 'percentages',
      difficulty: 'easy',
      stem: 'What is 10% of 200?',
      optionTexts: ['₹10', '₹20', '₹30', '₹40'],
    })
    const h2 = computeQuestionHash({
      topicSlug: 'Percentages',
      difficulty: 'EASY',
      stem: '  what   is 10% of 200? ',
      optionTexts: ['₹40', '₹20', '₹10', '₹30'],
    })
    expect(h1).toBe(h2)
    expect(h1).toMatch(/^[0-9a-f]{64}$/)
  })
})
