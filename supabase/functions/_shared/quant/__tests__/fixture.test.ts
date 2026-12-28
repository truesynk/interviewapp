// @vitest-environment node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { generateQuantQuestion } from '../registry.ts'
import { buildStoredQuestionBundle } from '../sanitize.ts'
import { MISTAKE_TYPES } from '../types.ts'

describe('real-generated-question SQL fixture', () => {
  it('matches generateQuantQuestion + buildStoredQuestionBundle output exactly for seed 8209', () => {
    const currentDir = path.dirname(fileURLToPath(import.meta.url))
    const fixturePath = path.resolve(
      currentDir,
      '../../../../tests/fixtures/real-generated-question.json',
    )
    const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'))
    const regenerated = buildStoredQuestionBundle(
      generateQuantQuestion(fixture.topicSlug, fixture.difficulty, fixture.seed),
    )

    expect(fixture).toEqual(regenerated)

    const wrongOptions = fixture.options.filter(
      (opt: { id: string }) => opt.id !== fixture.correctOptionId,
    )
    expect(wrongOptions).toHaveLength(3)
    for (const opt of wrongOptions) {
      expect(MISTAKE_TYPES).toContain(fixture.mistakeTags[opt.id])
    }
    expect(fixture.mistakeTags[fixture.correctOptionId]).toBeUndefined()
  })
})
