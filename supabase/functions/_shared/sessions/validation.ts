import { MAX_REQUEST_BODY_BYTES } from '../quant/config.ts'
import { isDifficulty, isQuantTopicSlug } from '../quant/registry.ts'
import {
  DEFAULT_PRACTICE_QUESTION_COUNT,
  MAX_PRACTICE_QUESTION_COUNT,
  MIN_PRACTICE_QUESTION_COUNT,
  SELECTED_OPTION_IDS,
  type SelectedOptionId,
  type ValidatedSessionIdRequest,
  type ValidatedStartSessionRequest,
  type ValidatedSubmitAnswerRequest,
} from './types.ts'

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; status: 400 | 413; error: string }

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value)
}

export function isSelectedOptionId(value: unknown): value is SelectedOptionId {
  return (
    typeof value === 'string' &&
    (SELECTED_OPTION_IDS as readonly string[]).includes(value)
  )
}

function parseJsonObject(
  rawBody: string,
  byteLength?: number,
): ValidationResult<Record<string, unknown>> {
  const actualBytes = byteLength ?? new TextEncoder().encode(rawBody).byteLength
  if (actualBytes > MAX_REQUEST_BODY_BYTES) {
    return { ok: false, status: 413, error: 'Request body is too large.' }
  }

  if (!rawBody.trim()) {
    return { ok: false, status: 400, error: 'Request body is required.' }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(rawBody)
  } catch {
    return { ok: false, status: 400, error: 'Request body must be valid JSON.' }
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      status: 400,
      error: 'Request body must be a JSON object.',
    }
  }

  return { ok: true, value: parsed as Record<string, unknown> }
}

/**
 * Validates start-session JSON input strictly.
 * Rejects mode !== 'practice' (when present), enforces questionCount in 1..10,
 * and ignores extra client fields (seed, answer, mistake_tags, seconds, etc.).
 */
export function parseStartSessionRequest(
  rawBody: string,
  byteLength?: number,
): ValidationResult<ValidatedStartSessionRequest> {
  const obj = parseJsonObject(rawBody, byteLength)
  if (!obj.ok) return obj

  const record = obj.value

  if (!isQuantTopicSlug(record.topicSlug)) {
    return { ok: false, status: 400, error: 'Unsupported topic.' }
  }

  if (!isDifficulty(record.difficulty)) {
    return { ok: false, status: 400, error: 'Unsupported difficulty.' }
  }

  if (record.mode !== undefined && record.mode !== 'practice') {
    return { ok: false, status: 400, error: 'Unsupported session mode.' }
  }

  let questionCount = DEFAULT_PRACTICE_QUESTION_COUNT
  if (record.questionCount !== undefined) {
    if (
      typeof record.questionCount !== 'number' ||
      !Number.isInteger(record.questionCount) ||
      record.questionCount < MIN_PRACTICE_QUESTION_COUNT ||
      record.questionCount > MAX_PRACTICE_QUESTION_COUNT
    ) {
      return {
        ok: false,
        status: 400,
        error: 'Question count must be an integer between 1 and 10.',
      }
    }
    questionCount = record.questionCount
  }

  return {
    ok: true,
    value: {
      topicSlug: record.topicSlug,
      difficulty: record.difficulty,
      mode: 'practice',
      questionCount,
    },
  }
}

/**
 * Validates submit-answer JSON input strictly.
 * Ignores extra client fields (seconds, isCorrect, mistake_tags, seed, etc.).
 */
export function parseSubmitAnswerRequest(
  rawBody: string,
  byteLength?: number,
): ValidationResult<ValidatedSubmitAnswerRequest> {
  const obj = parseJsonObject(rawBody, byteLength)
  if (!obj.ok) return obj

  const record = obj.value

  if (!isUuid(record.sessionId)) {
    return { ok: false, status: 400, error: 'Invalid session identifier.' }
  }

  if (!isUuid(record.itemId)) {
    return { ok: false, status: 400, error: 'Invalid item identifier.' }
  }

  if (!isSelectedOptionId(record.selectedOptionId)) {
    return { ok: false, status: 400, error: 'Invalid option selected.' }
  }

  return {
    ok: true,
    value: {
      sessionId: record.sessionId,
      itemId: record.itemId,
      selectedOptionId: record.selectedOptionId,
    },
  }
}

/**
 * Validates { sessionId } JSON input for next-item and finish-session.
 * Ignores extra client fields.
 */
export function parseSessionIdRequest(
  rawBody: string,
  byteLength?: number,
): ValidationResult<ValidatedSessionIdRequest> {
  const obj = parseJsonObject(rawBody, byteLength)
  if (!obj.ok) return obj

  const record = obj.value

  if (!isUuid(record.sessionId)) {
    return { ok: false, status: 400, error: 'Invalid session identifier.' }
  }

  return {
    ok: true,
    value: {
      sessionId: record.sessionId,
    },
  }
}
