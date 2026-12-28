import type { QuestionDifficulty, QuestionOption } from '@/types/database'

export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const
export type Difficulty = QuestionDifficulty

export const ANSWER_OPTIONS = ['a', 'b', 'c', 'd'] as const
export type AnswerOptionId = (typeof ANSWER_OPTIONS)[number]
export type SubmitOptionId = AnswerOptionId | 'skip'

export const MISTAKE_TAGS = [
  'wrong_formula',
  'calculation_slip',
  'misread',
  'trap',
] as const
export type MistakeTag = (typeof MISTAKE_TAGS)[number]

export interface GeneratorCatalogItem {
  slug: string
  name: string
  description: string
  defaultSeconds: Record<Difficulty, number>
}

export interface PracticeQuestionItem {
  itemId: string
  position: number
  versionId: string
  topicSlug: string | null
  difficulty: Difficulty
  seconds: number
  stem: string
  options: QuestionOption[]
  servedAt: string
}

export interface StartSessionRequest {
  topicSlug: string
  difficulty: Difficulty
  mode: 'practice'
  questionCount: 5 | 10
}

export interface StartSessionResponse {
  sessionId: string
  mode: 'practice'
  topicSlug: string
  difficulty: Difficulty
  totalQuestions: number
  startedAt: string
  deadlineAt: string | null
  currentItem: PracticeQuestionItem
}

export interface SubmitAnswerResponse {
  itemId: string
  status: 'answered' | 'skipped'
  selectedOptionId: SubmitOptionId
  isCorrect: boolean | null
  correctOptionId: AnswerOptionId | null
  explanation: string | null
  mistakeTag: MistakeTag | null
  secondsTaken: number
  cappedSeconds: number
  hasNextItem: boolean
  replayed: boolean
}

export interface NextItemResponse {
  item: PracticeQuestionItem | null
  allComplete: boolean
}

export interface MistakeBreakdown {
  wrong_formula: number
  calculation_slip: number
  misread: number
  trap: number
}

export interface SummaryItem {
  itemId: string
  position: number
  versionId: string
  stem: string
  options: QuestionOption[]
  difficulty: Difficulty
  defaultSeconds: number
  status: 'pending' | 'served' | 'answered' | 'skipped'
  selectedOptionId: SubmitOptionId | null
  isCorrect: boolean | null
  correctOptionId: AnswerOptionId | null
  explanation: string | null
  mistakeTag: MistakeTag | null
  secondsTaken: number | null
  cappedSeconds: number | null
}

export interface FinishSessionResponse {
  sessionId: string
  mode: 'practice' | 'mock'
  topicSlug: string | null
  difficulty: Difficulty | null
  status: 'finished'
  startedAt: string
  finishedAt: string
  totalQuestions: number
  answeredCount: number
  correctCount: number
  wrongCount: number
  skippedCount: number
  unansweredCount: number
  scorePct: number
  totalSeconds: number
  totalCappedSeconds: number
  mistakeBreakdown: MistakeBreakdown
  items: SummaryItem[]
}

export type ActiveSessionResumeState =
  | {
      kind: 'served'
      sessionId: string
      difficulty: Difficulty | null
      totalQuestions: number
      completedCount: number
      startedAt: string
      deadlineAt: string | null
      currentItem: PracticeQuestionItem
    }
  | {
      kind: 'pending'
      sessionId: string
      difficulty: Difficulty | null
      totalQuestions: number
      completedCount: number
      startedAt: string
      deadlineAt: string | null
      nextPosition: number
    }
  | {
      kind: 'all_complete'
      sessionId: string
      difficulty: Difficulty | null
      totalQuestions: number
      completedCount: number
      startedAt: string
      deadlineAt: string | null
    }

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
}

export interface MistakeTagMeta {
  tag: MistakeTag
  label: string
  color: string
  background: string
}

export const MISTAKE_TAG_META: Record<MistakeTag, MistakeTagMeta> = {
  wrong_formula: {
    tag: 'wrong_formula',
    label: 'Wrong formula',
    color: 'var(--dna-formula)',
    background: 'var(--dna-formula-bg)',
  },
  calculation_slip: {
    tag: 'calculation_slip',
    label: 'Calculation slip',
    color: 'var(--dna-slip)',
    background: 'var(--dna-slip-bg)',
  },
  misread: {
    tag: 'misread',
    label: 'Misread',
    color: 'var(--dna-misread)',
    background: 'var(--dna-misread-bg)',
  },
  trap: {
    tag: 'trap',
    label: 'Trap option',
    color: 'var(--dna-trap)',
    background: 'var(--dna-trap-bg)',
  },
}

export const SESSION_LENGTH_OPTIONS = [5, 10] as const
export type SessionLengthOption = (typeof SESSION_LENGTH_OPTIONS)[number]

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  if (mins === 0) return `${secs}s`
  if (secs === 0) return `${mins}m`
  return `${mins}m ${secs}s`
}

export function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export function formatTopicSlugFallback(slug: string | null): string {
  if (!slug) return 'Quantitative practice'
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => {
      if (part === 'hcf' || part === 'lcm') return part.toUpperCase()
      return part.charAt(0).toUpperCase() + part.slice(1)
    })
    .join(' ')
}
