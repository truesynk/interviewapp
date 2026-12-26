import { OPTION_IDS } from './config.ts'
import { computeQuestionHash, sha256Hex } from './hash.ts'
import { createPrng } from './prng.ts'
import type {
  InternalGeneratedQuestion,
  MistakeType,
  PublicQuestionOption,
  PublicQuestionPayload,
  StoredQuestionBundle,
} from './types.ts'

/**
 * Shuffles the 1 correct + 3 wrong options deterministically, assigns neutral IDs (a-d),
 * separates server-only answer_key/mistake_tags from public options, and computes canonical hash.
 */
export function buildStoredQuestionBundle(
  question: InternalGeneratedQuestion,
): StoredQuestionBundle {
  if (question.distractors.length !== 3) {
    throw new Error(
      `Expected exactly 3 distractors for ${question.topicSlug}, got ${question.distractors.length}`,
    )
  }

  const allRaw: Array<{
    text: string
    isCorrect: boolean
    mistakeType?: MistakeType
  }> = [
    { text: question.correctText, isCorrect: true },
    ...question.distractors.map((d) => ({
      text: d.text,
      isCorrect: false,
      mistakeType: d.mistakeType,
    })),
  ]

  const distinct = new Set(allRaw.map((item) => item.text.trim().toLowerCase()))
  if (distinct.size !== 4) {
    throw new Error(
      `Duplicate option text detected for ${question.topicSlug} (seed=${question.seed})`,
    )
  }

  const shuffleSeedHex = sha256Hex(
    `slot-shuffle::${question.topicSlug}::${question.difficulty}::${question.seed}`,
  ).slice(0, 8)
  const shufflePrng = createPrng(Number.parseInt(shuffleSeedHex, 16) >>> 0)
  const shuffled = shufflePrng.shuffle(allRaw)

  let correctOptionId: 'a' | 'b' | 'c' | 'd' | null = null
  const options: PublicQuestionOption[] = []
  const mistakeTags: Partial<Record<'a' | 'b' | 'c' | 'd', MistakeType>> = {}

  shuffled.forEach((entry, index) => {
    const id = OPTION_IDS[index]
    options.push({ id, text: entry.text })
    if (entry.isCorrect) {
      correctOptionId = id
    } else if (entry.mistakeType) {
      mistakeTags[id] = entry.mistakeType
    }
  })

  if (!correctOptionId) {
    throw new Error('Shuffled options are missing a correct answer')
  }

  const hash = computeQuestionHash({
    topicSlug: question.topicSlug,
    difficulty: question.difficulty,
    stem: question.stem,
    optionTexts: options.map((opt) => opt.text),
  })

  return {
    topicSlug: question.topicSlug,
    difficulty: question.difficulty,
    seconds: question.seconds,
    stem: question.stem,
    hash,
    options,
    correctOptionId,
    correctValue: question.correctText,
    mistakeTags,
    explanation: question.explanation,
    seed: question.seed,
  }
}

/**
 * Whitelist-only public payload constructor.
 * Never includes correct answer, explanation, mistake_tags, seed, or hash.
 */
export function toPublicQuestionPayload(source: {
  questionId: string
  versionId: string
  topicSlug: PublicQuestionPayload['topicSlug']
  difficulty: PublicQuestionPayload['difficulty']
  seconds: number
  stem: string
  options: readonly { id: string; text: string }[]
}): PublicQuestionPayload {
  const sanitizedOptions: PublicQuestionOption[] = source.options.map((opt) => {
    if (opt.id !== 'a' && opt.id !== 'b' && opt.id !== 'c' && opt.id !== 'd') {
      throw new Error(`Unexpected option id: ${opt.id}`)
    }
    return {
      id: opt.id,
      text: opt.text,
    }
  })

  return {
    questionId: source.questionId,
    versionId: source.versionId,
    topicSlug: source.topicSlug,
    difficulty: source.difficulty,
    seconds: source.seconds,
    stem: source.stem,
    options: sanitizedOptions,
  }
}
