import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseEnvConfig } from '@/lib/supabase'
import type { QuestionDifficulty, QuestionOption } from '@/types/database'
import type {
  ActiveSessionResumeState,
  Difficulty,
  FinishSessionResponse,
  GeneratorCatalogItem,
  NextItemResponse,
  PracticeQuestionItem,
  SessionLengthOption,
  StartSessionResponse,
  SubmitAnswerResponse,
  SubmitOptionId,
} from './types'

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000

const NETWORK_ERROR_PATTERN =
  /failed to fetch|networkerror|network request failed|network error|load failed|err_network|timeout|timed out|abort|econnrefused|fetch failed|offline/i

const RAW_INTERNAL_PATTERN =
  /postgres|pgrst|relation\s|column\s|syntax error|permission denied|violates|constraint|stack|traceback|\{\s*"|\bselect\b|\binsert\b|\bupdate\b|\bdelete\b/i

type EdgeFunctionName =
  | 'start-session'
  | 'submit-answer'
  | 'next-item'
  | 'finish-session'

const KNOWN_SAFE_MESSAGES: readonly string[] = [
  'A different answer has already been submitted for this question.',
  'This session has expired.',
  'The deadline for this session has passed.',
  'This session is no longer active.',
  'This question is not ready to be answered yet.',
  'Daily question limit reached. Please try again tomorrow.',
  'Too many requests. Please wait a moment and try again.',
]

export class PracticeApiError extends Error {
  readonly status: number | undefined
  readonly code: string | undefined

  constructor(message: string, status?: number, code?: string) {
    super(message)
    this.name = 'PracticeApiError'
    this.status = status
    this.code = code
  }
}

interface GeneratorRow {
  slug: string
  name: string
  description: string | null
  default_seconds: Record<string, unknown> | null
}

interface PracticeSessionRow {
  id: string
  mode: string
  topic_id: string | null
  difficulty: string | null
  question_count: number
  started_at: string
  deadline_at: string | null
  status: string
}

interface SessionItemRow {
  id: string
  session_id: string
  position: number
  version_id: string
  served_at: string | null
  status: 'pending' | 'served' | 'answered' | 'skipped'
}

interface QuestionVersionRow {
  id: string
  body: string
  options: QuestionOption[]
  difficulty: QuestionDifficulty
  seconds: number
}

function parseDefaultSeconds(raw: unknown): Record<Difficulty, number> {
  const fallback: Record<Difficulty, number> = {
    easy: 45,
    medium: 60,
    hard: 90,
  }
  if (!raw || typeof raw !== 'object') return fallback
  const obj = raw as Record<string, unknown>
  const readNum = (key: Difficulty): number => {
    const val = obj[key]
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      return Math.round(val)
    }
    return fallback[key]
  }
  return {
    easy: readNum('easy'),
    medium: readNum('medium'),
    hard: readNum('hard'),
  }
}

function isDifficultyValue(value: unknown): value is Difficulty {
  return value === 'easy' || value === 'medium' || value === 'hard'
}

function normalizeOptions(raw: unknown): QuestionOption[] {
  if (!Array.isArray(raw)) return []
  const result: QuestionOption[] = []
  for (const entry of raw) {
    if (
      entry &&
      typeof entry === 'object' &&
      'id' in entry &&
      'text' in entry &&
      typeof entry.id === 'string' &&
      typeof entry.text === 'string'
    ) {
      result.push({ id: entry.id, text: entry.text })
    }
  }
  return result
}

function mapNetworkOrGenericError(
  err: unknown,
  fallbackMessage: string,
): PracticeApiError {
  if (err instanceof PracticeApiError) return err
  if (
    err instanceof TypeError ||
    (err instanceof Error && NETWORK_ERROR_PATTERN.test(err.message))
  ) {
    return new PracticeApiError(
      'Unable to reach the server. Check your internet connection and try again.',
      0,
      'network_error',
    )
  }
  return new PracticeApiError(fallbackMessage)
}

function sanitizeEdgeErrorMessage(
  status: number,
  payload: unknown,
  fallbackMessage: string,
): string {
  const rawMessage =
    payload && typeof payload === 'object'
      ? typeof (payload as { error?: unknown }).error === 'string'
        ? (payload as { error: string }).error.trim()
        : typeof (payload as { message?: unknown }).message === 'string'
          ? (payload as { message: string }).message.trim()
          : ''
      : ''

  if (status === 401) {
    return 'Your session has expired. Please sign in again.'
  }
  if (status === 403) {
    return "You don't have permission to perform this action."
  }
  if (status === 404) {
    return "We couldn't find that practice session or question."
  }
  if (status === 429) {
    if (/daily/i.test(rawMessage)) {
      return 'Daily question limit reached. Please try again tomorrow.'
    }
    return 'Too many requests right now. Please wait a moment and try again.'
  }
  if (status === 409) {
    const exactMatch = KNOWN_SAFE_MESSAGES.find((msg) => msg === rawMessage)
    if (exactMatch) return exactMatch
    return 'This practice session could not be updated. Please refresh and try again.'
  }
  if (status === 400) {
    return 'Those practice options look invalid. Please check your selection and try again.'
  }
  if (
    rawMessage &&
    KNOWN_SAFE_MESSAGES.includes(rawMessage) &&
    !RAW_INTERNAL_PATTERN.test(rawMessage)
  ) {
    return rawMessage
  }
  return fallbackMessage
}

/**
 * Loads active quantitative topic generators via explicit PostgREST column projection.
 * Active filtering is enforced by RLS (generators_select_active); `is_active` is not granted to `authenticated`.
 */
export async function fetchActiveQuantGenerators(
  client: SupabaseClient,
): Promise<GeneratorCatalogItem[]> {
  try {
    const { data, error } = await client
      .from('generators')
      .select('slug, name, description, default_seconds')
      .order('name')

    if (error) {
      throw new PracticeApiError(
        "We couldn't load quantitative topics right now. Please try again.",
      )
    }

    const rows = (data ?? []) as GeneratorRow[]
    return rows.map((row) => ({
      slug: row.slug,
      name: row.name,
      description: row.description ?? '',
      defaultSeconds: parseDefaultSeconds(row.default_seconds),
    }))
  } catch (err) {
    throw mapNetworkOrGenericError(
      err,
      "We couldn't load quantitative topics right now. Please try again.",
    )
  }
}

/**
 * Checks for an active practice session (<24h old) using strictly allowed non-answer columns.
 * Never queries answer_keys or grading/timing columns on session_items.
 */
export async function fetchActivePracticeSession(
  client: SupabaseClient,
  nowMs: number = Date.now(),
): Promise<ActiveSessionResumeState | null> {
  try {
    const { data: sessionData, error: sessionError } = await client
      .from('practice_sessions')
      .select(
        'id, mode, topic_id, difficulty, question_count, started_at, deadline_at, status',
      )
      .eq('status', 'active')
      .eq('mode', 'practice')
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (sessionError || !sessionData) {
      return null
    }

    const sessionRow = sessionData as PracticeSessionRow
    const startedMs = Date.parse(sessionRow.started_at)
    if (!Number.isFinite(startedMs) || startedMs < nowMs - TWENTY_FOUR_HOURS_MS) {
      return null
    }

    const { data: itemsData, error: itemsError } = await client
      .from('session_items')
      .select('id, session_id, position, version_id, served_at, status')
      .eq('session_id', sessionRow.id)
      .order('position', { ascending: true })

    if (itemsError || !itemsData) {
      return null
    }

    const items = itemsData as SessionItemRow[]
    if (items.length === 0) {
      return null
    }

    const totalQuestions = sessionRow.question_count || items.length
    const completedCount = items.filter(
      (item) => item.status === 'answered' || item.status === 'skipped',
    ).length
    const difficulty = isDifficultyValue(sessionRow.difficulty)
      ? sessionRow.difficulty
      : null

    const servedItem = items.find((item) => item.status === 'served')
    if (servedItem && servedItem.served_at) {
      const { data: versionData, error: versionError } = await client
        .from('question_versions')
        .select('id, body, options, difficulty, seconds')
        .eq('id', servedItem.version_id)
        .maybeSingle()

      if (versionError || !versionData) {
        return null
      }

      const version = versionData as QuestionVersionRow
      const currentItem: PracticeQuestionItem = {
        itemId: servedItem.id,
        position: servedItem.position,
        versionId: version.id,
        topicSlug: null,
        difficulty: isDifficultyValue(version.difficulty)
          ? version.difficulty
          : difficulty ?? 'medium',
        seconds: version.seconds,
        stem: version.body,
        options: normalizeOptions(version.options),
        servedAt: servedItem.served_at,
      }

      return {
        kind: 'served',
        sessionId: sessionRow.id,
        difficulty,
        totalQuestions,
        completedCount,
        startedAt: sessionRow.started_at,
        deadlineAt: sessionRow.deadline_at,
        currentItem,
      }
    }

    const pendingItem = items.find((item) => item.status === 'pending')
    if (pendingItem) {
      return {
        kind: 'pending',
        sessionId: sessionRow.id,
        difficulty,
        totalQuestions,
        completedCount,
        startedAt: sessionRow.started_at,
        deadlineAt: sessionRow.deadline_at,
        nextPosition: pendingItem.position,
      }
    }

    return {
      kind: 'all_complete',
      sessionId: sessionRow.id,
      difficulty,
      totalQuestions,
      completedCount,
      startedAt: sessionRow.started_at,
      deadlineAt: sessionRow.deadline_at,
    }
  } catch {
    return null
  }
}

async function invokeEdgeFunction<T>(
  client: SupabaseClient,
  functionName: EdgeFunctionName,
  body: Record<string, unknown>,
  fallbackErrorMessage: string,
): Promise<T> {
  const env = getSupabaseEnvConfig()
  if (!env.url || !env.publishableKey) {
    throw new PracticeApiError(
      'Practice service is not configured right now. Please try again later.',
    )
  }

  let accessToken: string | undefined
  try {
    const { data, error } = await client.auth.getSession()
    if (error || !data.session?.access_token) {
      throw new PracticeApiError(
        'Your session has expired. Please sign in again.',
        401,
        'unauthorized',
      )
    }
    accessToken = data.session.access_token
  } catch (err) {
    throw mapNetworkOrGenericError(
      err,
      'Your session has expired. Please sign in again.',
    )
  }

  const endpoint = `${env.url.replace(/\/+$/, '')}/functions/v1/${functionName}`

  let response: Response
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        apikey: env.publishableKey,
      },
      body: JSON.stringify(body),
    })
  } catch (err) {
    throw mapNetworkOrGenericError(err, fallbackErrorMessage)
  }

  let parsed: unknown = null
  try {
    const text = await response.text()
    parsed = text ? (JSON.parse(text) as unknown) : null
  } catch {
    parsed = null
  }

  if (!response.ok) {
    throw new PracticeApiError(
      sanitizeEdgeErrorMessage(response.status, parsed, fallbackErrorMessage),
      response.status,
    )
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new PracticeApiError(fallbackErrorMessage, response.status)
  }

  return parsed as T
}

export async function startPracticeSession(
  client: SupabaseClient,
  params: {
    topicSlug: string
    difficulty: Difficulty
    questionCount: SessionLengthOption
  },
): Promise<StartSessionResponse> {
  return invokeEdgeFunction<StartSessionResponse>(
    client,
    'start-session',
    {
      topicSlug: params.topicSlug,
      difficulty: params.difficulty,
      mode: 'practice',
      questionCount: params.questionCount,
    },
    "We couldn't start your practice session right now. Please try again.",
  )
}

export async function submitPracticeAnswer(
  client: SupabaseClient,
  params: {
    sessionId: string
    itemId: string
    selectedOptionId: SubmitOptionId
  },
): Promise<SubmitAnswerResponse> {
  return invokeEdgeFunction<SubmitAnswerResponse>(
    client,
    'submit-answer',
    {
      sessionId: params.sessionId,
      itemId: params.itemId,
      selectedOptionId: params.selectedOptionId,
    },
    "We couldn't submit your answer right now. Please try again.",
  )
}

export async function fetchNextPracticeItem(
  client: SupabaseClient,
  sessionId: string,
): Promise<NextItemResponse> {
  return invokeEdgeFunction<NextItemResponse>(
    client,
    'next-item',
    { sessionId },
    "We couldn't load the next question right now. Please try again.",
  )
}

export async function finishPracticeSession(
  client: SupabaseClient,
  sessionId: string,
): Promise<FinishSessionResponse> {
  return invokeEdgeFunction<FinishSessionResponse>(
    client,
    'finish-session',
    { sessionId },
    "We couldn't finish this session and build your summary. Please try again.",
  )
}
