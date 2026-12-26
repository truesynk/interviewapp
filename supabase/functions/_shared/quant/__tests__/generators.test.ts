// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { DIFFICULTY_CONFIG } from '../config.ts'
import { generateQuantQuestion } from '../registry.ts'
import { buildStoredQuestionBundle } from '../sanitize.ts'
import {
  DIFFICULTIES,
  MISTAKE_TYPES,
  QUANT_TOPIC_SLUGS,
  type MistakeType,
} from '../types.ts'

describe('Quant batch 1 generators', () => {
  for (const topicSlug of QUANT_TOPIC_SLUGS) {
    describe(topicSlug, () => {
      it('is deterministic for identical seeds across all difficulties', () => {
        for (const difficulty of DIFFICULTIES) {
          const seed = 424242
          const first = buildStoredQuestionBundle(
            generateQuantQuestion(topicSlug, difficulty, seed),
          )
          const second = buildStoredQuestionBundle(
            generateQuantQuestion(topicSlug, difficulty, seed),
          )
          expect(second).toEqual(first)
        }
      })

      it('produces 1 correct option, 4 distinct valid options, and clean formatting across 60 seeds per level', () => {
        const seenMistakes = new Set<MistakeType>()

        for (const difficulty of DIFFICULTIES) {
          const expectedSeconds = DIFFICULTY_CONFIG[difficulty].seconds

          for (let i = 1; i <= 60; i++) {
            const seed = i * 997 + 17
            const internal = generateQuantQuestion(topicSlug, difficulty, seed)
            expect(internal.topicSlug).toBe(topicSlug)
            expect(internal.difficulty).toBe(difficulty)
            expect(internal.seconds).toBe(expectedSeconds)
            expect(internal.stem.trim().length).toBeGreaterThan(20)
            expect(internal.explanation.trim().length).toBeGreaterThan(10)

            const bundle = buildStoredQuestionBundle(internal)
            expect(bundle.options).toHaveLength(4)

            const ids = bundle.options.map((o) => o.id).sort()
            expect(ids).toEqual(['a', 'b', 'c', 'd'])

            const texts = bundle.options.map((o) => o.text)
            const uniqueTexts = new Set(texts.map((t) => t.trim().toLowerCase()))
            expect(uniqueTexts.size).toBe(4)

            for (const text of texts) {
              expect(text.trim().length).toBeGreaterThan(0)
              expect(text).not.toMatch(/NaN|Infinity|undefined|null/i)
              // Never emit ugly floating-point trails (at most 2 decimal places).
              expect(text).not.toMatch(/\.\d{3,}/)
            }

            const correctMatches = bundle.options.filter(
              (o) => o.id === bundle.correctOptionId,
            )
            expect(correctMatches).toHaveLength(1)
            expect(correctMatches[0].text).toBe(bundle.correctValue)

            const wrongOptions = bundle.options.filter(
              (o) => o.id !== bundle.correctOptionId,
            )
            expect(wrongOptions).toHaveLength(3)
            expect(bundle.mistakeTags[bundle.correctOptionId]).toBeUndefined()

            for (const wrong of wrongOptions) {
              const tag = bundle.mistakeTags[wrong.id]
              expect(tag).toBeDefined()
              expect(MISTAKE_TYPES).toContain(tag)
              if (tag) seenMistakes.add(tag)
            }
          }
        }

        // Every mistake tag must be exercised across the seed batch for each topic.
        for (const tag of MISTAKE_TYPES) {
          expect(seenMistakes.has(tag)).toBe(true)
        }
      })

      it('produces sensible numeric magnitudes and no absurd values', () => {
        for (const difficulty of DIFFICULTIES) {
          for (let seed = 10; seed <= 35; seed++) {
            const bundle = buildStoredQuestionBundle(
              generateQuantQuestion(topicSlug, difficulty, seed),
            )
            for (const opt of bundle.options) {
              const numericMatches = opt.text.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/g)
              if (!numericMatches) continue
              for (const rawNum of numericMatches) {
                const value = Number(rawNum)
                expect(Number.isFinite(value)).toBe(true)
                expect(Math.abs(value)).toBeLessThan(10_000_000)
              }
            }
          }
        }
      })
    })
  }
})
