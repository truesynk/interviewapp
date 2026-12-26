export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const
export type Difficulty = (typeof DIFFICULTIES)[number]

export const MISTAKE_TYPES = [
  'wrong_formula',
  'calculation_slip',
  'misread',
  'trap',
] as const
export type MistakeType = (typeof MISTAKE_TYPES)[number]

export const SLIP_KINDS = [
  'digit_swap',
  'dropped_carry',
  'place_value',
  'wrong_last_step',
] as const
export type SlipKind = (typeof SLIP_KINDS)[number]

export const QUANT_TOPIC_SLUGS = [
  'percentages',
  'profit-and-loss',
  'discount',
  'simple-interest',
  'compound-interest',
  'ratio-and-proportion',
  'averages',
  'time-and-work',
  'speed-time-distance',
  'hcf-and-lcm',
] as const
export type QuantTopicSlug = (typeof QUANT_TOPIC_SLUGS)[number]

export interface DistractorCandidate {
  mistakeType: MistakeType
  slipKind?: SlipKind
  text: string
  rationale: string
}

export interface InternalGeneratedQuestion {
  topicSlug: QuantTopicSlug
  difficulty: Difficulty
  seconds: number
  seed: number
  stem: string
  correctText: string
  distractors: readonly DistractorCandidate[]
  explanation: string
  /** Structured integer/string parameters for independent second-method cross-check tests only. Never sent to browser. */
  crossCheck: Record<string, string | number>
}

export interface PublicQuestionOption {
  id: 'a' | 'b' | 'c' | 'd'
  text: string
}

export interface PublicQuestionPayload {
  questionId: string
  versionId: string
  topicSlug: QuantTopicSlug
  difficulty: Difficulty
  seconds: number
  stem: string
  options: PublicQuestionOption[]
}

export interface StoredQuestionBundle {
  topicSlug: QuantTopicSlug
  difficulty: Difficulty
  seconds: number
  stem: string
  hash: string
  options: PublicQuestionOption[]
  correctOptionId: 'a' | 'b' | 'c' | 'd'
  correctValue: string
  mistakeTags: Partial<Record<'a' | 'b' | 'c' | 'd', MistakeType>>
  explanation: string
  seed: number
}

export type TopicGenerator = (
  seed: number,
  difficulty: Difficulty,
) => InternalGeneratedQuestion
