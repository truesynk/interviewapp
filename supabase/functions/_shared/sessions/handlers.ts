import { OPTION_IDS } from '../quant/config.ts'
import {
  buildCorsHeaders,
  buildErrorResponse,
  buildJsonResponse,
  isOriginAllowed,
  readBodyWithByteLimit,
} from '../quant/http.ts'
import {
  generateQuantQuestion,
  isDifficulty,
  isQuantTopicSlug,
} from '../quant/registry.ts'
import { buildStoredQuestionBundle } from '../quant/sanitize.ts'
import {
  MISTAKE_TYPES,
  type MistakeType,
  type PublicQuestionOption,
} from '../quant/types.ts'
import {
  DAILY_GENERATION_LIMIT,
  MAX_DUPLICATE_RETRY_ATTEMPTS,
  MAX_REQUEST_BODY_BYTES,
  RATE_LIMIT_WINDOW_SECONDS,
  SESSION_ITEM_STATUSES,
  SESSION_MODES,
  SESSION_RATE_LIMITS,
  type BaseSessionDeps,
  type FinishSessionDeps,
  type FinishSessionResponse,
  type FinishSessionSummaryItem,
  type InsertedSessionQuestionRow,
  type MistakeBreakdown,
  type NextItemDeps,
  type NextItemResponse,
  type PublicSessionItem,
  type SessionItemStatus,
  type SessionMode,
  type SessionRateLimitBucket,
  type StartSessionDeps,
  type StartSessionResponse,
  type SubmitAnswerDeps,
  type SubmitAnswerMockResponse,
  type SubmitAnswerPracticeResponse,
  type SubmitAnswerResponse,
} from './types.ts'
import {
  isSelectedOptionId,
  parseSessionIdRequest,
  parseStartSessionRequest,
  parseSubmitAnswerRequest,
  type ValidationResult,
} from './validation.ts'

const RPC_ERROR_MAP: ReadonlyArray<
  readonly [code: string, status: 404 | 409, message: string]
> = [
  ['SESSION_NOT_FOUND', 404, 'Session not found.'],
  ['ITEM_NOT_FOUND', 404, 'Question not found.'],
  [
    'ANSWER_ALREADY_SUBMITTED',
    409,
    'A different answer has already been submitted for this question.',
  ],
  ['SESSION_EXPIRED', 409, 'This session has expired.'],
  [
    'SESSION_DEADLINE_PASSED',
    409,
    'The deadline for this session has passed.',
  ],
  ['SESSION_NOT_ACTIVE', 409, 'This session is no longer active.'],
  ['ITEM_NOT_SERVED', 409, 'This question is not ready to be answered yet.'],
]

function extractErrorMessage(error: unknown): string | null {
  if (error instanceof Error) {
    return error.message
  }
  if (error !== null && typeof error === 'object' && 'message' in error) {
    const msg = (error as { message: unknown }).message
    return typeof msg === 'string' ? msg : null
  }
  if (typeof error === 'string') {
    return error
  }
  return null
}

function mapRpcError(
  error: unknown,
): { status: 404 | 409; message: string } | null {
  const message = extractErrorMessage(error)
  if (!message) return null
  const normalized = message.trim()

  for (const [code, status, publicMessage] of RPC_ERROR_MAP) {
    if (normalized === code || normalized.includes(code)) {
      return { status, message: publicMessage }
    }
  }
  return null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isOptionId(value: unknown): value is 'a' | 'b' | 'c' | 'd' {
  return (
    typeof value === 'string' &&
    (OPTION_IDS as readonly string[]).includes(value)
  )
}

function isMistakeType(value: unknown): value is MistakeType {
  return (
    typeof value === 'string' &&
    (MISTAKE_TYPES as readonly string[]).includes(value)
  )
}

function isSessionItemStatus(value: unknown): value is SessionItemStatus {
  return (
    typeof value === 'string' &&
    (SESSION_ITEM_STATUSES as readonly string[]).includes(value)
  )
}

function isSessionMode(value: unknown): value is SessionMode {
  return (
    typeof value === 'string' &&
    (SESSION_MODES as readonly string[]).includes(value)
  )
}

function sanitizeOptions(raw: unknown): PublicQuestionOption[] {
  if (!Array.isArray(raw)) {
    throw new Error('Expected options array')
  }
  return raw.map((entry) => {
    if (!isRecord(entry) || !isOptionId(entry.id) || typeof entry.text !== 'string') {
      throw new Error('Invalid option entry')
    }
    return { id: entry.id, text: entry.text }
  })
}

function requireString(obj: Record<string, unknown>, key: string): string {
  const value = obj[key]
  if (typeof value !== 'string') {
    throw new Error(`Expected string for ${key}`)
  }
  return value
}

function requireNumber(obj: Record<string, unknown>, key: string): number {
  const value = obj[key]
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Expected finite number for ${key}`)
  }
  return value
}

function requireBoolean(obj: Record<string, unknown>, key: string): boolean {
  const value = obj[key]
  if (typeof value !== 'boolean') {
    throw new Error(`Expected boolean for ${key}`)
  }
  return value
}

function toPublicSessionItem(raw: unknown): PublicSessionItem {
  if (!isRecord(raw)) {
    throw new Error('Expected session item object')
  }
  const topicSlug = raw.topicSlug
  if (!isQuantTopicSlug(topicSlug)) {
    throw new Error(`Invalid topicSlug in session item: ${String(topicSlug)}`)
  }
  const difficulty = raw.difficulty
  if (!isDifficulty(difficulty)) {
    throw new Error(`Invalid difficulty in session item: ${String(difficulty)}`)
  }

  return {
    itemId: requireString(raw, 'itemId'),
    position: requireNumber(raw, 'position'),
    versionId: requireString(raw, 'versionId'),
    topicSlug,
    difficulty,
    seconds: requireNumber(raw, 'seconds'),
    stem: requireString(raw, 'stem'),
    options: sanitizeOptions(raw.options),
    servedAt: requireString(raw, 'servedAt'),
  }
}

function toStartSessionResponse(raw: unknown): StartSessionResponse {
  if (!isRecord(raw)) {
    throw new Error('Expected start session response object')
  }
  const topicSlug = raw.topicSlug
  if (!isQuantTopicSlug(topicSlug)) {
    throw new Error(`Invalid topicSlug in session response: ${String(topicSlug)}`)
  }
  const difficulty = raw.difficulty
  if (!isDifficulty(difficulty)) {
    throw new Error(`Invalid difficulty in session response: ${String(difficulty)}`)
  }
  const deadlineAt = raw.deadlineAt
  if (deadlineAt !== null && typeof deadlineAt !== 'string') {
    throw new Error('Invalid deadlineAt in session response')
  }

  return {
    sessionId: requireString(raw, 'sessionId'),
    mode: 'practice',
    topicSlug,
    difficulty,
    totalQuestions: requireNumber(raw, 'totalQuestions'),
    startedAt: requireString(raw, 'startedAt'),
    deadlineAt,
    currentItem: toPublicSessionItem(raw.currentItem),
  }
}

function toNextItemResponse(raw: unknown): NextItemResponse {
  if (!isRecord(raw)) {
    throw new Error('Expected next item response object')
  }
  const allComplete = requireBoolean(raw, 'allComplete')
  const item = raw.item === null ? null : toPublicSessionItem(raw.item)
  return { item, allComplete }
}

function toSubmitAnswerResponse(raw: unknown): SubmitAnswerResponse {
  if (!isRecord(raw)) {
    throw new Error('Expected submit answer response object')
  }
  const status = raw.status
  if (!isSessionItemStatus(status)) {
    throw new Error(`Invalid status in submit answer response: ${String(status)}`)
  }
  const itemId = requireString(raw, 'itemId')
  const hasNextItem = requireBoolean(raw, 'hasNextItem')
  const replayed = requireBoolean(raw, 'replayed')

  // Mock mode: strictly whitelist minimal fields so zero grading info can ever leak.
  if (raw.accepted === true || raw.mode === 'mock') {
    const mockPayload: SubmitAnswerMockResponse = {
      itemId,
      status,
      accepted: true,
      hasNextItem,
      replayed,
    }
    return mockPayload
  }

  // Practice mode: strictly whitelist feedback fields.
  const selectedOptionId = raw.selectedOptionId
  if (!isSelectedOptionId(selectedOptionId)) {
    throw new Error('Invalid selectedOptionId in submit answer response')
  }
  const isCorrect = raw.isCorrect
  if (isCorrect !== null && typeof isCorrect !== 'boolean') {
    throw new Error('Invalid isCorrect in submit answer response')
  }
  const correctOptionId = raw.correctOptionId
  if (correctOptionId !== null && !isOptionId(correctOptionId)) {
    throw new Error('Invalid correctOptionId in submit answer response')
  }
  const explanation = raw.explanation
  if (explanation !== null && typeof explanation !== 'string') {
    throw new Error('Invalid explanation in submit answer response')
  }
  const mistakeTag = raw.mistakeTag
  if (mistakeTag !== null && !isMistakeType(mistakeTag)) {
    throw new Error('Invalid mistakeTag in submit answer response')
  }

  const practicePayload: SubmitAnswerPracticeResponse = {
    itemId,
    status,
    selectedOptionId,
    isCorrect,
    correctOptionId,
    explanation,
    mistakeTag,
    secondsTaken: requireNumber(raw, 'secondsTaken'),
    cappedSeconds: requireNumber(raw, 'cappedSeconds'),
    hasNextItem,
    replayed,
  }
  return practicePayload
}

function toMistakeBreakdown(raw: unknown): MistakeBreakdown {
  if (!isRecord(raw)) {
    throw new Error('Expected mistakeBreakdown object')
  }
  return {
    wrong_formula: requireNumber(raw, 'wrong_formula'),
    calculation_slip: requireNumber(raw, 'calculation_slip'),
    misread: requireNumber(raw, 'misread'),
    trap: requireNumber(raw, 'trap'),
  }
}

function toFinishSummaryItem(raw: unknown): FinishSessionSummaryItem {
  if (!isRecord(raw)) {
    throw new Error('Expected summary item object')
  }
  const difficulty = raw.difficulty
  if (!isDifficulty(difficulty)) {
    throw new Error(`Invalid difficulty in summary item: ${String(difficulty)}`)
  }
  const status = raw.status
  if (!isSessionItemStatus(status)) {
    throw new Error(`Invalid status in summary item: ${String(status)}`)
  }
  const selectedOptionId = raw.selectedOptionId
  if (selectedOptionId !== null && !isSelectedOptionId(selectedOptionId)) {
    throw new Error('Invalid selectedOptionId in summary item')
  }
  const isCorrect = raw.isCorrect
  if (isCorrect !== null && typeof isCorrect !== 'boolean') {
    throw new Error('Invalid isCorrect in summary item')
  }
  const correctOptionId = raw.correctOptionId
  if (correctOptionId !== null && !isOptionId(correctOptionId)) {
    throw new Error('Invalid correctOptionId in summary item')
  }
  const explanation = raw.explanation
  if (explanation !== null && typeof explanation !== 'string') {
    throw new Error('Invalid explanation in summary item')
  }
  const mistakeTag = raw.mistakeTag
  if (mistakeTag !== null && !isMistakeType(mistakeTag)) {
    throw new Error('Invalid mistakeTag in summary item')
  }
  const secondsTaken = raw.secondsTaken
  if (secondsTaken !== null && (typeof secondsTaken !== 'number' || !Number.isFinite(secondsTaken))) {
    throw new Error('Invalid secondsTaken in summary item')
  }
  const cappedSeconds = raw.cappedSeconds
  if (cappedSeconds !== null && (typeof cappedSeconds !== 'number' || !Number.isFinite(cappedSeconds))) {
    throw new Error('Invalid cappedSeconds in summary item')
  }

  const isCompletedItem = status === 'answered' || status === 'skipped'

  return {
    itemId: requireString(raw, 'itemId'),
    position: requireNumber(raw, 'position'),
    versionId: requireString(raw, 'versionId'),
    stem: requireString(raw, 'stem'),
    options: sanitizeOptions(raw.options),
    difficulty,
    defaultSeconds: requireNumber(raw, 'defaultSeconds'),
    status,
    selectedOptionId,
    isCorrect,
    correctOptionId: isCompletedItem ? correctOptionId : null,
    explanation: isCompletedItem ? explanation : null,
    mistakeTag,
    secondsTaken,
    cappedSeconds,
  }
}

function toFinishSessionResponse(raw: unknown): FinishSessionResponse {
  if (!isRecord(raw)) {
    throw new Error('Expected finish session response object')
  }
  const mode = raw.mode
  if (!isSessionMode(mode)) {
    throw new Error(`Invalid mode in finish response: ${String(mode)}`)
  }
  const topicSlug = raw.topicSlug
  if (topicSlug !== null && !isQuantTopicSlug(topicSlug)) {
    throw new Error(`Invalid topicSlug in finish response: ${String(topicSlug)}`)
  }
  const difficulty = raw.difficulty
  if (difficulty !== null && !isDifficulty(difficulty)) {
    throw new Error(`Invalid difficulty in finish response: ${String(difficulty)}`)
  }
  if (!Array.isArray(raw.items)) {
    throw new Error('Expected items array in finish response')
  }

  return {
    sessionId: requireString(raw, 'sessionId'),
    mode,
    topicSlug,
    difficulty,
    status: 'finished',
    startedAt: requireString(raw, 'startedAt'),
    finishedAt: requireString(raw, 'finishedAt'),
    totalQuestions: requireNumber(raw, 'totalQuestions'),
    answeredCount: requireNumber(raw, 'answeredCount'),
    correctCount: requireNumber(raw, 'correctCount'),
    wrongCount: requireNumber(raw, 'wrongCount'),
    skippedCount: requireNumber(raw, 'skippedCount'),
    unansweredCount: requireNumber(raw, 'unansweredCount'),
    scorePct: requireNumber(raw, 'scorePct'),
    totalSeconds: requireNumber(raw, 'totalSeconds'),
    totalCappedSeconds: requireNumber(raw, 'totalCappedSeconds'),
    mistakeBreakdown: toMistakeBreakdown(raw.mistakeBreakdown),
    items: raw.items.map(toFinishSummaryItem),
  }
}

async function runPreamble<T>(
  deps: BaseSessionDeps,
  request: Request,
  bucket: SessionRateLimitBucket,
  parseBody: (rawBody: string, byteLength?: number) => ValidationResult<T>,
  genericErrorMessage: string,
): Promise<
  | { ok: true; userId: string; value: T; corsHeaders: Record<string, string> }
  | { ok: false; response: Response }
> {
  const origin = request.headers.get('origin')
  const corsHeaders = buildCorsHeaders(origin, deps.allowedOrigins)

  if (!isOriginAllowed(origin, deps.allowedOrigins)) {
    return {
      ok: false,
      response: buildErrorResponse(403, 'Origin is not allowed.', corsHeaders),
    }
  }

  if (request.method === 'OPTIONS') {
    return {
      ok: false,
      response: new Response(null, { status: 204, headers: corsHeaders }),
    }
  }

  if (request.method !== 'POST') {
    return {
      ok: false,
      response: buildErrorResponse(405, 'Method not allowed.', corsHeaders, {
        Allow: 'POST, OPTIONS',
      }),
    }
  }

  let userId: string | null = null
  try {
    userId = await deps.verifyUserId(request.headers.get('authorization'))
  } catch (err) {
    deps.logError('auth_verify_failed', err)
    return {
      ok: false,
      response: buildErrorResponse(
        500,
        'Unable to verify authentication.',
        corsHeaders,
      ),
    }
  }

  if (!userId) {
    return {
      ok: false,
      response: buildErrorResponse(401, 'Authentication required.', corsHeaders),
    }
  }

  const bodyRead = await readBodyWithByteLimit(request, MAX_REQUEST_BODY_BYTES)
  if (!bodyRead.ok) {
    return {
      ok: false,
      response: buildErrorResponse(bodyRead.status, bodyRead.error, corsHeaders),
    }
  }

  const parsed = parseBody(bodyRead.text, bodyRead.byteLength)
  if (!parsed.ok) {
    return {
      ok: false,
      response: buildErrorResponse(parsed.status, parsed.error, corsHeaders),
    }
  }

  let allowed = false
  try {
    allowed = await deps.checkAndRecordRateLimit(
      userId,
      bucket,
      SESSION_RATE_LIMITS[bucket],
      RATE_LIMIT_WINDOW_SECONDS,
    )
  } catch (err) {
    deps.logError('rate_limit_check_failed', err)
    return {
      ok: false,
      response: buildErrorResponse(500, genericErrorMessage, corsHeaders),
    }
  }

  if (!allowed) {
    return {
      ok: false,
      response: buildErrorResponse(
        429,
        'Too many requests. Please wait a minute before trying again.',
        corsHeaders,
        { 'Retry-After': String(RATE_LIMIT_WINDOW_SECONDS) },
      ),
    }
  }

  return { ok: true, userId, value: parsed.value, corsHeaders }
}

function handleRpcFailure(
  deps: BaseSessionDeps,
  context: string,
  err: unknown,
  genericErrorMessage: string,
  corsHeaders: Record<string, string>,
): Response {
  const mapped = mapRpcError(err)
  if (mapped) {
    return buildErrorResponse(mapped.status, mapped.message, corsHeaders)
  }
  deps.logError(context, err)
  return buildErrorResponse(500, genericErrorMessage, corsHeaders)
}

export async function handleStartSessionRequest(
  deps: StartSessionDeps,
  request: Request,
): Promise<Response> {
  const genericError = 'Unable to start session.'
  const preamble = await runPreamble(
    deps,
    request,
    'start_session',
    parseStartSessionRequest,
    genericError,
  )
  if (!preamble.ok) return preamble.response

  const { userId, value, corsHeaders } = preamble
  const dailyLimit = deps.dailyGenerationLimit ?? DAILY_GENERATION_LIMIT

  let withinDailyBudget = false
  try {
    withinDailyBudget = await deps.consumeDailyGenerationBudget(
      userId,
      value.questionCount,
      dailyLimit,
    )
  } catch (err) {
    deps.logError('daily_budget_check_failed', err)
    return buildErrorResponse(500, genericError, corsHeaders)
  }

  if (!withinDailyBudget) {
    return buildErrorResponse(
      429,
      'Daily question limit reached. Please try again tomorrow.',
      corsHeaders,
    )
  }

  const maxAttempts = deps.maxDuplicateRetries ?? MAX_DUPLICATE_RETRY_ATTEMPTS
  const versionIds: string[] = []
  const seenVersionIds = new Set<string>()

  try {
    for (let slot = 0; slot < value.questionCount; slot++) {
      let lastStored: InsertedSessionQuestionRow | null = null

      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const seed = deps.generateSeed()
        const internal = generateQuantQuestion(
          value.topicSlug,
          value.difficulty,
          seed,
        )
        const bundle = buildStoredQuestionBundle(internal)
        const stored = await deps.insertGeneratedQuestion(bundle)
        lastStored = stored

        if (!stored.wasDuplicate && !seenVersionIds.has(stored.versionId)) {
          break
        }
      }

      if (!lastStored) {
        throw new Error('No question row returned from persistence layer')
      }

      // On duplicate hash, always keep the stored versionId verbatim.
      versionIds.push(lastStored.versionId)
      seenVersionIds.add(lastStored.versionId)
    }

    const rawSession = await deps.createPracticeSession(
      userId,
      value.topicSlug,
      value.difficulty,
      versionIds,
    )
    const responsePayload = toStartSessionResponse(rawSession)
    return buildJsonResponse(200, responsePayload, corsHeaders)
  } catch (err) {
    return handleRpcFailure(
      deps,
      'start_session_failed',
      err,
      genericError,
      corsHeaders,
    )
  }
}

export async function handleSubmitAnswerRequest(
  deps: SubmitAnswerDeps,
  request: Request,
): Promise<Response> {
  const genericError = 'Unable to submit answer.'
  const preamble = await runPreamble(
    deps,
    request,
    'submit_answer',
    parseSubmitAnswerRequest,
    genericError,
  )
  if (!preamble.ok) return preamble.response

  const { userId, value, corsHeaders } = preamble

  try {
    const rawResult = await deps.submitSessionAnswer(
      userId,
      value.sessionId,
      value.itemId,
      value.selectedOptionId,
    )
    const responsePayload = toSubmitAnswerResponse(rawResult)
    return buildJsonResponse(200, responsePayload, corsHeaders)
  } catch (err) {
    return handleRpcFailure(
      deps,
      'submit_answer_failed',
      err,
      genericError,
      corsHeaders,
    )
  }
}

export async function handleNextItemRequest(
  deps: NextItemDeps,
  request: Request,
): Promise<Response> {
  const genericError = 'Unable to load next question.'
  const preamble = await runPreamble(
    deps,
    request,
    'next_item',
    parseSessionIdRequest,
    genericError,
  )
  if (!preamble.ok) return preamble.response

  const { userId, value, corsHeaders } = preamble

  try {
    const rawResult = await deps.serveNextSessionItem(userId, value.sessionId)
    const responsePayload = toNextItemResponse(rawResult)
    return buildJsonResponse(200, responsePayload, corsHeaders)
  } catch (err) {
    return handleRpcFailure(
      deps,
      'next_item_failed',
      err,
      genericError,
      corsHeaders,
    )
  }
}

export async function handleFinishSessionRequest(
  deps: FinishSessionDeps,
  request: Request,
): Promise<Response> {
  const genericError = 'Unable to finish session.'
  const preamble = await runPreamble(
    deps,
    request,
    'finish_session',
    parseSessionIdRequest,
    genericError,
  )
  if (!preamble.ok) return preamble.response

  const { userId, value, corsHeaders } = preamble

  try {
    const rawResult = await deps.finishPracticeSession(userId, value.sessionId)
    const responsePayload = toFinishSessionResponse(rawResult)
    return buildJsonResponse(200, responsePayload, corsHeaders)
  } catch (err) {
    return handleRpcFailure(
      deps,
      'finish_session_failed',
      err,
      genericError,
      corsHeaders,
    )
  }
}
