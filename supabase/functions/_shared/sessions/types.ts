import {
  MAX_DUPLICATE_RETRY_ATTEMPTS,
  MAX_REQUEST_BODY_BYTES,
  RATE_LIMIT_WINDOW_SECONDS,
} from '../quant/config.ts'
import type {
  Difficulty,
  MistakeType,
  PublicQuestionOption,
  QuantTopicSlug,
  StoredQuestionBundle,
} from '../quant/types.ts'

export {
  MAX_DUPLICATE_RETRY_ATTEMPTS,
  MAX_REQUEST_BODY_BYTES,
  RATE_LIMIT_WINDOW_SECONDS,
}

export const SESSION_RATE_LIMIT_BUCKETS = [
  'start_session',
  'submit_answer',
  'next_item',
  'finish_session',
] as const
export type SessionRateLimitBucket = (typeof SESSION_RATE_LIMIT_BUCKETS)[number]

export const SESSION_RATE_LIMITS: Readonly<Record<SessionRateLimitBucket, number>> = {
  start_session: 3,
  submit_answer: 60,
  next_item: 60,
  finish_session: 20,
} as const

export const DAILY_GENERATION_LIMIT = 200
export const DEFAULT_PRACTICE_QUESTION_COUNT = 5
export const MIN_PRACTICE_QUESTION_COUNT = 1
export const MAX_PRACTICE_QUESTION_COUNT = 10

export const SELECTED_OPTION_IDS = ['a', 'b', 'c', 'd', 'skip'] as const
export type SelectedOptionId = (typeof SELECTED_OPTION_IDS)[number]

export const SESSION_MODES = ['practice', 'mock'] as const
export type SessionMode = (typeof SESSION_MODES)[number]

export const SESSION_ITEM_STATUSES = [
  'pending',
  'served',
  'answered',
  'skipped',
] as const
export type SessionItemStatus = (typeof SESSION_ITEM_STATUSES)[number]

export interface PublicSessionItem {
  itemId: string
  position: number
  versionId: string
  topicSlug: QuantTopicSlug
  difficulty: Difficulty
  seconds: number
  stem: string
  options: PublicQuestionOption[]
  servedAt: string
}

export interface StartSessionResponse {
  sessionId: string
  mode: 'practice'
  topicSlug: QuantTopicSlug
  difficulty: Difficulty
  totalQuestions: number
  startedAt: string
  deadlineAt: string | null
  currentItem: PublicSessionItem
}

export interface NextItemResponse {
  item: PublicSessionItem | null
  allComplete: boolean
}

export interface SubmitAnswerPracticeResponse {
  itemId: string
  status: SessionItemStatus
  selectedOptionId: SelectedOptionId
  isCorrect: boolean | null
  correctOptionId: 'a' | 'b' | 'c' | 'd' | null
  explanation: string | null
  mistakeTag: MistakeType | null
  secondsTaken: number
  cappedSeconds: number
  hasNextItem: boolean
  replayed: boolean
}

export interface SubmitAnswerMockResponse {
  itemId: string
  status: SessionItemStatus
  accepted: true
  hasNextItem: boolean
  replayed: boolean
}

export type SubmitAnswerResponse =
  | SubmitAnswerPracticeResponse
  | SubmitAnswerMockResponse

export interface MistakeBreakdown {
  wrong_formula: number
  calculation_slip: number
  misread: number
  trap: number
}

export interface FinishSessionSummaryItem {
  itemId: string
  position: number
  versionId: string
  stem: string
  options: PublicQuestionOption[]
  difficulty: Difficulty
  defaultSeconds: number
  status: SessionItemStatus
  selectedOptionId: SelectedOptionId | null
  isCorrect: boolean | null
  correctOptionId: 'a' | 'b' | 'c' | 'd' | null
  explanation: string | null
  mistakeTag: MistakeType | null
  secondsTaken: number | null
  cappedSeconds: number | null
}

export interface FinishSessionResponse {
  sessionId: string
  mode: SessionMode
  topicSlug: QuantTopicSlug | null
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
  items: FinishSessionSummaryItem[]
}

export interface ValidatedStartSessionRequest {
  topicSlug: QuantTopicSlug
  difficulty: Difficulty
  mode: 'practice'
  questionCount: number
}

export interface ValidatedSubmitAnswerRequest {
  sessionId: string
  itemId: string
  selectedOptionId: SelectedOptionId
}

export interface ValidatedSessionIdRequest {
  sessionId: string
}

export interface InsertedSessionQuestionRow {
  questionId: string
  versionId: string
  topicSlug: QuantTopicSlug
  difficulty: Difficulty
  seconds: number
  body: string
  options: PublicQuestionOption[]
  wasDuplicate: boolean
}

export interface BaseSessionDeps {
  allowedOrigins: ReadonlySet<string>
  verifyUserId(authHeader: string | null): Promise<string | null>
  checkAndRecordRateLimit(
    userId: string,
    bucket: SessionRateLimitBucket,
    limit: number,
    windowSeconds: number,
  ): Promise<boolean>
  logError(context: string, error: unknown): void
}

export interface StartSessionDeps extends BaseSessionDeps {
  consumeDailyGenerationBudget(
    userId: string,
    amount: number,
    dailyLimit: number,
  ): Promise<boolean>
  generateSeed(): number
  insertGeneratedQuestion(
    bundle: StoredQuestionBundle,
  ): Promise<InsertedSessionQuestionRow>
  createPracticeSession(
    userId: string,
    topicSlug: QuantTopicSlug,
    difficulty: Difficulty,
    versionIds: readonly string[],
  ): Promise<unknown>
  maxDuplicateRetries?: number
  dailyGenerationLimit?: number
}

export interface SubmitAnswerDeps extends BaseSessionDeps {
  submitSessionAnswer(
    userId: string,
    sessionId: string,
    itemId: string,
    selectedOptionId: SelectedOptionId,
  ): Promise<unknown>
}

export interface NextItemDeps extends BaseSessionDeps {
  serveNextSessionItem(userId: string, sessionId: string): Promise<unknown>
}

export interface FinishSessionDeps extends BaseSessionDeps {
  finishPracticeSession(userId: string, sessionId: string): Promise<unknown>
}
