import {
  MAX_DUPLICATE_RETRY_ATTEMPTS,
  MAX_RATE_LIMIT_PER_MINUTE,
  MAX_REQUEST_BODY_BYTES,
  RATE_LIMIT_WINDOW_SECONDS,
} from './config.ts'
import {
  buildCorsHeaders,
  buildErrorResponse,
  buildJsonResponse,
  isOriginAllowed,
  parseAndValidateGenerateRequest,
  readBodyWithByteLimit,
} from './http.ts'
import { generateQuantQuestion, isDifficulty, isQuantTopicSlug } from './registry.ts'
import { buildStoredQuestionBundle, toPublicQuestionPayload } from './sanitize.ts'
import type {
  Difficulty,
  PublicQuestionOption,
  QuantTopicSlug,
  StoredQuestionBundle,
} from './types.ts'

export interface InsertedQuestionRow {
  questionId: string
  versionId: string
  topicSlug: QuantTopicSlug
  difficulty: Difficulty
  seconds: number
  body: string
  options: PublicQuestionOption[]
  wasDuplicate: boolean
}

export interface GenerateQuestionDeps {
  allowedOrigins: ReadonlySet<string>
  verifyUserId(authHeader: string | null): Promise<string | null>
  checkAndRecordRateLimit(
    userId: string,
    limit: number,
    windowSeconds: number,
  ): Promise<boolean>
  generateSeed(): number
  insertGeneratedQuestion(bundle: StoredQuestionBundle): Promise<InsertedQuestionRow>
  logError(context: string, error: unknown): void
  maxDuplicateRetries?: number
}

function buildPublicFromStoredRow(row: InsertedQuestionRow) {
  if (!isQuantTopicSlug(row.topicSlug)) {
    throw new Error(`Stored row returned unsupported topicSlug: ${String(row.topicSlug)}`)
  }
  if (!isDifficulty(row.difficulty)) {
    throw new Error(`Stored row returned unsupported difficulty: ${String(row.difficulty)}`)
  }
  return toPublicQuestionPayload({
    questionId: row.questionId,
    versionId: row.versionId,
    topicSlug: row.topicSlug,
    difficulty: row.difficulty,
    seconds: row.seconds,
    stem: row.body,
    options: row.options,
  })
}

export async function handleGenerateQuestionRequest(
  deps: GenerateQuestionDeps,
  request: Request,
): Promise<Response> {
  const origin = request.headers.get('origin')
  const corsHeaders = buildCorsHeaders(origin, deps.allowedOrigins)

  if (!isOriginAllowed(origin, deps.allowedOrigins)) {
    return buildErrorResponse(403, 'Origin is not allowed.', corsHeaders)
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders })
  }

  if (request.method !== 'POST') {
    return buildErrorResponse(405, 'Method not allowed.', corsHeaders, {
      Allow: 'POST, OPTIONS',
    })
  }

  let userId: string | null = null
  try {
    userId = await deps.verifyUserId(request.headers.get('authorization'))
  } catch (err) {
    deps.logError('auth_verify_failed', err)
    return buildErrorResponse(500, 'Unable to verify authentication.', corsHeaders)
  }

  if (!userId) {
    return buildErrorResponse(401, 'Authentication required.', corsHeaders)
  }

  const bodyRead = await readBodyWithByteLimit(request, MAX_REQUEST_BODY_BYTES)
  if (!bodyRead.ok) {
    return buildErrorResponse(bodyRead.status, bodyRead.error, corsHeaders)
  }

  const parsed = parseAndValidateGenerateRequest(bodyRead.text, bodyRead.byteLength)
  if (!parsed.ok) {
    return buildErrorResponse(parsed.status, parsed.error, corsHeaders)
  }

  let allowed = false
  try {
    allowed = await deps.checkAndRecordRateLimit(
      userId,
      MAX_RATE_LIMIT_PER_MINUTE,
      RATE_LIMIT_WINDOW_SECONDS,
    )
  } catch (err) {
    deps.logError('rate_limit_check_failed', err)
    return buildErrorResponse(500, 'Unable to generate question.', corsHeaders)
  }

  if (!allowed) {
    return buildErrorResponse(
      429,
      'Too many requests. Please wait a minute before trying again.',
      corsHeaders,
      { 'Retry-After': String(RATE_LIMIT_WINDOW_SECONDS) },
    )
  }

  const maxAttempts = deps.maxDuplicateRetries ?? MAX_DUPLICATE_RETRY_ATTEMPTS
  let lastStored: InsertedQuestionRow | null = null

  try {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const seed = deps.generateSeed()
      const internal = generateQuantQuestion(
        parsed.value.topicSlug,
        parsed.value.difficulty,
        seed,
      )
      const bundle = buildStoredQuestionBundle(internal)
      const stored = await deps.insertGeneratedQuestion(bundle)
      lastStored = stored

      if (!stored.wasDuplicate) {
        return buildJsonResponse(200, buildPublicFromStoredRow(stored), corsHeaders)
      }
    }

    if (lastStored) {
      // Duplicate hash: always return the STORED stem and options from the database verbatim.
      return buildJsonResponse(200, buildPublicFromStoredRow(lastStored), corsHeaders)
    }

    throw new Error('No question row returned from persistence layer')
  } catch (err) {
    deps.logError('generate_question_failed', err)
    return buildErrorResponse(500, 'Unable to generate question.', corsHeaders)
  }
}
