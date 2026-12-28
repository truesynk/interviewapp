// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { buildAllowedOrigins } from '../../quant/http.ts'
import {
  handleFinishSessionRequest,
  handleNextItemRequest,
  handleStartSessionRequest,
  handleSubmitAnswerRequest,
} from '../handlers.ts'
import {
  DAILY_GENERATION_LIMIT,
  MAX_REQUEST_BODY_BYTES,
  SESSION_RATE_LIMITS,
  type FinishSessionDeps,
  type InsertedSessionQuestionRow,
  type NextItemDeps,
  type StartSessionDeps,
  type SubmitAnswerDeps,
} from '../types.ts'

const SESSION_ID = '11111111-1111-4111-8111-111111111111'
const ITEM_ID = '22222222-2222-4222-8222-222222222222'
const VERSION_ID = '33333333-3333-4333-8333-333333333333'
const STORED_VERSION_ID = '44444444-4444-4444-8444-444444444444'
const ALLOWED_ORIGIN = 'https://aptitude-app.pages.dev'

function makeRequest(
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  const serialized = typeof body === 'string' ? body : JSON.stringify(body)
  return new Request(`https://example.supabase.co/functions/v1/${path}`, {
    method: 'POST',
    headers: {
      Origin: 'http://localhost:5173',
      Authorization: 'Bearer valid-jwt',
      'Content-Type': 'application/json',
      ...headers,
    },
    body: serialized,
  })
}

function makeStartDeps(overrides: Partial<StartSessionDeps> = {}): StartSessionDeps {
  let seedCounter = 100
  let versionCounter = 0
  return {
    allowedOrigins: buildAllowedOrigins(ALLOWED_ORIGIN),
    verifyUserId: vi.fn(async (auth) => (auth === 'Bearer valid-jwt' ? 'user-1' : null)),
    checkAndRecordRateLimit: vi.fn(async () => true),
    consumeDailyGenerationBudget: vi.fn(async () => true),
    generateSeed: vi.fn(() => ++seedCounter),
    insertGeneratedQuestion: vi.fn(async (bundle): Promise<InsertedSessionQuestionRow> => {
      versionCounter += 1
      return {
        questionId: `q-${versionCounter}`,
        versionId: `00000000-0000-4000-8000-${String(versionCounter).padStart(12, '0')}`,
        topicSlug: bundle.topicSlug,
        difficulty: bundle.difficulty,
        seconds: bundle.seconds,
        body: bundle.stem,
        options: bundle.options,
        wasDuplicate: false,
      }
    }),
    createPracticeSession: vi.fn(async (_userId, topicSlug, difficulty, versionIds) => ({
      sessionId: SESSION_ID,
      mode: 'practice',
      topicSlug,
      difficulty,
      totalQuestions: versionIds.length,
      startedAt: '2026-12-28T10:00:00.000Z',
      deadlineAt: null,
      // Intentionally inject leaked server-only fields to verify whitelisting strips them.
      user_id: 'user-1',
      seed: 999,
      correctOptionId: 'a',
      explanation: 'SHOULD_NOT_LEAK',
      mistakeTags: { b: 'trap' },
      currentItem: {
        itemId: ITEM_ID,
        position: 1,
        versionId: versionIds[0],
        topicSlug,
        difficulty,
        seconds: 45,
        stem: 'What is 10% of 200?',
        options: [
          { id: 'a', text: '20', isCorrect: true },
          { id: 'b', text: '10', mistakeTag: 'trap' },
          { id: 'c', text: '30' },
          { id: 'd', text: '40' },
        ],
        servedAt: '2026-12-28T10:00:00.000Z',
        correctOptionId: 'a',
        explanation: 'SHOULD_NOT_LEAK',
        mistakeTags: { b: 'trap' },
        seed: 999,
      },
    })),
    logError: vi.fn(),
    ...overrides,
  }
}

function makeSubmitDeps(overrides: Partial<SubmitAnswerDeps> = {}): SubmitAnswerDeps {
  return {
    allowedOrigins: buildAllowedOrigins(ALLOWED_ORIGIN),
    verifyUserId: vi.fn(async (auth) => (auth === 'Bearer valid-jwt' ? 'user-1' : null)),
    checkAndRecordRateLimit: vi.fn(async () => true),
    submitSessionAnswer: vi.fn(async () => ({
      itemId: ITEM_ID,
      status: 'answered',
      selectedOptionId: 'b',
      isCorrect: false,
      correctOptionId: 'a',
      explanation: 'Multiply by 0.10.',
      mistakeTag: 'trap',
      secondsTaken: 14,
      cappedSeconds: 14,
      hasNextItem: true,
      replayed: false,
      generatorSeed: 12345,
    })),
    logError: vi.fn(),
    ...overrides,
  }
}

function makeNextDeps(overrides: Partial<NextItemDeps> = {}): NextItemDeps {
  return {
    allowedOrigins: buildAllowedOrigins(ALLOWED_ORIGIN),
    verifyUserId: vi.fn(async (auth) => (auth === 'Bearer valid-jwt' ? 'user-1' : null)),
    checkAndRecordRateLimit: vi.fn(async () => true),
    serveNextSessionItem: vi.fn(async () => ({
      item: {
        itemId: ITEM_ID,
        position: 2,
        versionId: VERSION_ID,
        topicSlug: 'percentages',
        difficulty: 'medium',
        seconds: 60,
        stem: 'What is 25% of 80?',
        options: [
          { id: 'a', text: '20', correct: true },
          { id: 'b', text: '15' },
          { id: 'c', text: '25' },
          { id: 'd', text: '30' },
        ],
        servedAt: '2026-12-28T10:01:00.000Z',
        correctOptionId: 'a',
        explanation: 'LEAK',
        mistakeTags: { b: 'calculation_slip' },
        seed: 555,
      },
      allComplete: false,
      extraServerField: 'LEAK',
    })),
    logError: vi.fn(),
    ...overrides,
  }
}

function makeFinishDeps(overrides: Partial<FinishSessionDeps> = {}): FinishSessionDeps {
  return {
    allowedOrigins: buildAllowedOrigins(ALLOWED_ORIGIN),
    verifyUserId: vi.fn(async (auth) => (auth === 'Bearer valid-jwt' ? 'user-1' : null)),
    checkAndRecordRateLimit: vi.fn(async () => true),
    finishPracticeSession: vi.fn(async () => ({
      sessionId: SESSION_ID,
      mode: 'practice',
      topicSlug: 'percentages',
      difficulty: 'easy',
      status: 'finished',
      startedAt: '2026-12-28T10:00:00.000Z',
      finishedAt: '2026-12-28T10:05:00.000Z',
      totalQuestions: 2,
      answeredCount: 1,
      correctCount: 0,
      wrongCount: 1,
      skippedCount: 1,
      unansweredCount: 0,
      scorePct: 0,
      totalSeconds: 20,
      totalCappedSeconds: 20,
      user_id: 'SHOULD_NOT_LEAK',
      mistakeBreakdown: {
        wrong_formula: 0,
        calculation_slip: 0,
        misread: 0,
        trap: 1,
      },
      items: [
        {
          itemId: ITEM_ID,
          position: 1,
          versionId: VERSION_ID,
          stem: 'What is 10% of 200?',
          options: [
            { id: 'a', text: '20' },
            { id: 'b', text: '10' },
            { id: 'c', text: '30' },
            { id: 'd', text: '40' },
          ],
          difficulty: 'easy',
          defaultSeconds: 45,
          status: 'answered',
          selectedOptionId: 'b',
          isCorrect: false,
          correctOptionId: 'a',
          explanation: 'Multiply by 0.10.',
          mistakeTag: 'trap',
          secondsTaken: 14,
          cappedSeconds: 14,
          generatorSeed: 777,
        },
      ],
    })),
    logError: vi.fn(),
    ...overrides,
  }
}

describe('shared session request preamble (CORS, method, auth, body limit, 500 masking)', () => {
  it('handles allowed OPTIONS (204), blocks unknown origin (403), and enforces POST (405)', async () => {
    const deps = makeNextDeps()

    const preflight = await handleNextItemRequest(
      deps,
      new Request('https://example.supabase.co/functions/v1/next-item', {
        method: 'OPTIONS',
        headers: { Origin: ALLOWED_ORIGIN },
      }),
    )
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get('Access-Control-Allow-Origin')).toBe(ALLOWED_ORIGIN)

    const blocked = await handleNextItemRequest(
      deps,
      new Request('https://example.supabase.co/functions/v1/next-item', {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil.example' },
      }),
    )
    expect(blocked.status).toBe(403)
    expect(blocked.headers.get('Access-Control-Allow-Origin')).toBeNull()

    const getRes = await handleNextItemRequest(
      deps,
      new Request('https://example.supabase.co/functions/v1/next-item', {
        method: 'GET',
        headers: { Origin: ALLOWED_ORIGIN },
      }),
    )
    expect(getRes.status).toBe(405)
    expect(getRes.headers.get('Allow')).toBe('POST, OPTIONS')
  })

  it('returns 401 when unauthenticated and 500 when auth verification throws', async () => {
    const deps = makeStartDeps()
    const unauth = await handleStartSessionRequest(
      deps,
      makeRequest(
        'start-session',
        { topicSlug: 'percentages', difficulty: 'easy' },
        { Authorization: 'Bearer bad' },
      ),
    )
    expect(unauth.status).toBe(401)
    expect(deps.checkAndRecordRateLimit).not.toHaveBeenCalled()

    const logError = vi.fn()
    const throwingDeps = makeStartDeps({
      verifyUserId: vi.fn(async () => {
        throw new Error('SECRET_AUTH_STACK_TRACE')
      }),
      logError,
    })
    const errRes = await handleStartSessionRequest(
      throwingDeps,
      makeRequest('start-session', { topicSlug: 'percentages', difficulty: 'easy' }),
    )
    expect(errRes.status).toBe(500)
    const text = await errRes.text()
    expect(text).not.toContain('SECRET_AUTH_STACK_TRACE')
    expect(logError).toHaveBeenCalledWith('auth_verify_failed', expect.any(Error))
  })

  it('rejects oversized bodies (> 1024 bytes) with 413', async () => {
    const big = JSON.stringify({
      sessionId: SESSION_ID,
      padding: 'x'.repeat(MAX_REQUEST_BODY_BYTES + 100),
    })
    const res = await handleNextItemRequest(makeNextDeps(), makeRequest('next-item', big))
    expect(res.status).toBe(413)
  })

  it('masks unknown internal RPC errors as generic 500 and logs them', async () => {
    const logError = vi.fn()
    const deps = makeSubmitDeps({
      submitSessionAnswer: vi.fn(async () => {
        throw { message: 'INTERNAL_PG_SECRET: relation missing' }
      }),
      logError,
    })
    const res = await handleSubmitAnswerRequest(
      deps,
      makeRequest('submit-answer', {
        sessionId: SESSION_ID,
        itemId: ITEM_ID,
        selectedOptionId: 'a',
      }),
    )
    expect(res.status).toBe(500)
    const text = await res.text()
    expect(text).not.toContain('INTERNAL_PG_SECRET')
    expect(JSON.parse(text)).toEqual({ error: 'Unable to submit answer.' })
    expect(logError).toHaveBeenCalledWith('submit_answer_failed', expect.anything())
  })
})

describe('start-session handler', () => {
  it('rejects mode:"mock" and other invalid modes with 400', async () => {
    const deps = makeStartDeps()
    expect(
      (
        await handleStartSessionRequest(
          deps,
          makeRequest('start-session', {
            topicSlug: 'percentages',
            difficulty: 'easy',
            mode: 'mock',
          }),
        )
      ).status,
    ).toBe(400)

    expect(
      (
        await handleStartSessionRequest(
          deps,
          makeRequest('start-session', {
            topicSlug: 'percentages',
            difficulty: 'easy',
            mode: 'ranked',
          }),
        )
      ).status,
    ).toBe(400)

    expect(deps.createPracticeSession).not.toHaveBeenCalled()
  })

  it('validates topicSlug, difficulty, and questionCount bounds (1..10)', async () => {
    const deps = makeStartDeps()
    const badCases = [
      { topicSlug: 'unknown', difficulty: 'easy' },
      { topicSlug: 'percentages', difficulty: 'extreme' },
      { topicSlug: 'percentages', difficulty: 'easy', questionCount: 0 },
      { topicSlug: 'percentages', difficulty: 'easy', questionCount: 11 },
      { topicSlug: 'percentages', difficulty: 'easy', questionCount: 2.5 },
      { topicSlug: 'percentages', difficulty: 'easy', questionCount: '5' },
    ]
    for (const payload of badCases) {
      const res = await handleStartSessionRequest(deps, makeRequest('start-session', payload))
      expect(res.status).toBe(400)
    }
    expect(deps.consumeDailyGenerationBudget).not.toHaveBeenCalled()
  })

  it('enforces 3/min rate limit (429 with Retry-After)', async () => {
    const rateSpy = vi.fn(async () => false)
    const deps = makeStartDeps({ checkAndRecordRateLimit: rateSpy })
    const res = await handleStartSessionRequest(
      deps,
      makeRequest('start-session', { topicSlug: 'percentages', difficulty: 'easy' }),
    )
    expect(res.status).toBe(429)
    expect(res.headers.get('Retry-After')).toBe('60')
    expect(rateSpy).toHaveBeenCalledWith(
      'user-1',
      'start_session',
      SESSION_RATE_LIMITS.start_session,
      60,
    )
    expect(SESSION_RATE_LIMITS.start_session).toBe(3)
    expect(deps.consumeDailyGenerationBudget).not.toHaveBeenCalled()
  })

  it('enforces daily generation cap of 200 (429)', async () => {
    const budgetSpy = vi.fn(async () => false)
    const deps = makeStartDeps({ consumeDailyGenerationBudget: budgetSpy })
    const res = await handleStartSessionRequest(
      deps,
      makeRequest('start-session', {
        topicSlug: 'percentages',
        difficulty: 'easy',
        questionCount: 5,
      }),
    )
    expect(res.status).toBe(429)
    expect(await res.json()).toEqual({
      error: 'Daily question limit reached. Please try again tomorrow.',
    })
    expect(budgetSpy).toHaveBeenCalledWith('user-1', 5, DAILY_GENERATION_LIMIT)
    expect(DAILY_GENERATION_LIMIT).toBe(200)
    expect(deps.insertGeneratedQuestion).not.toHaveBeenCalled()
  })

  it('retries duplicates up to maxDuplicateRetries and always keeps the stored versionId', async () => {
    const insertSpy = vi.fn(async (bundle): Promise<InsertedSessionQuestionRow> => ({
      questionId: 'q-dup',
      versionId: STORED_VERSION_ID,
      topicSlug: bundle.topicSlug,
      difficulty: bundle.difficulty,
      seconds: bundle.seconds,
      body: bundle.stem,
      options: bundle.options,
      wasDuplicate: true,
    }))
    const createSpy = vi.fn(async (_u, topicSlug, difficulty, versionIds) => ({
      sessionId: SESSION_ID,
      mode: 'practice',
      topicSlug,
      difficulty,
      totalQuestions: versionIds.length,
      startedAt: '2026-12-28T10:00:00.000Z',
      deadlineAt: null,
      currentItem: {
        itemId: ITEM_ID,
        position: 1,
        versionId: versionIds[0],
        topicSlug,
        difficulty,
        seconds: 45,
        stem: 'Stored stem',
        options: [
          { id: 'a', text: '1' },
          { id: 'b', text: '2' },
          { id: 'c', text: '3' },
          { id: 'd', text: '4' },
        ],
        servedAt: '2026-12-28T10:00:00.000Z',
      },
    }))
    const deps = makeStartDeps({
      insertGeneratedQuestion: insertSpy,
      createPracticeSession: createSpy,
      maxDuplicateRetries: 3,
    })

    const res = await handleStartSessionRequest(
      deps,
      makeRequest('start-session', {
        topicSlug: 'percentages',
        difficulty: 'easy',
        questionCount: 1,
      }),
    )
    expect(res.status).toBe(200)
    expect(insertSpy).toHaveBeenCalledTimes(3)
    expect(createSpy).toHaveBeenCalledWith(
      'user-1',
      'percentages',
      'easy',
      [STORED_VERSION_ID],
    )
  })

  it('defaults questionCount to 5, ignores extra fields, and strips answer/tag/explanation/seed', async () => {
    const generateSeed = vi.fn(() => 424242)
    const deps = makeStartDeps({ generateSeed })
    const res = await handleStartSessionRequest(
      deps,
      makeRequest('start-session', {
        topicSlug: 'discount',
        difficulty: 'medium',
        seed: 1,
        answer: 'a',
        mistake_tags: { b: 'trap' },
        seconds: 999,
      }),
    )
    expect(res.status).toBe(200)
    expect(deps.consumeDailyGenerationBudget).toHaveBeenCalledWith('user-1', 5, 200)
    expect(generateSeed).toHaveBeenCalledTimes(5)

    const body = (await res.json()) as Record<string, unknown>
    expect(Object.keys(body).sort()).toEqual([
      'currentItem',
      'deadlineAt',
      'difficulty',
      'mode',
      'sessionId',
      'startedAt',
      'topicSlug',
      'totalQuestions',
    ])
    const serialized = JSON.stringify(body)
    expect(serialized).not.toContain('SHOULD_NOT_LEAK')
    expect(serialized).not.toContain('correctOptionId')
    expect(serialized).not.toContain('mistakeTag')
    expect(serialized).not.toContain('explanation')
    expect(serialized).not.toContain('seed')

    const currentItem = body.currentItem as Record<string, unknown>
    expect(Object.keys(currentItem).sort()).toEqual([
      'difficulty',
      'itemId',
      'options',
      'position',
      'seconds',
      'servedAt',
      'stem',
      'topicSlug',
      'versionId',
    ])
    for (const opt of currentItem.options as Array<Record<string, unknown>>) {
      expect(Object.keys(opt).sort()).toEqual(['id', 'text'])
    }
  })
})

describe('submit-answer handler', () => {
  it('grades practice answers and returns full whitelisted feedback', async () => {
    const deps = makeSubmitDeps()
    const res = await handleSubmitAnswerRequest(
      deps,
      makeRequest('submit-answer', {
        sessionId: SESSION_ID,
        itemId: ITEM_ID,
        selectedOptionId: 'b',
        seconds: 1,
        isCorrect: true,
      }),
    )
    expect(res.status).toBe(200)
    const body = (await res.json()) as Record<string, unknown>
    expect(body).toEqual({
      itemId: ITEM_ID,
      status: 'answered',
      selectedOptionId: 'b',
      isCorrect: false,
      correctOptionId: 'a',
      explanation: 'Multiply by 0.10.',
      mistakeTag: 'trap',
      secondsTaken: 14,
      cappedSeconds: 14,
      hasNextItem: true,
      replayed: false,
    })
  })

  it('accepts "skip" without mistakeTag', async () => {
    const deps = makeSubmitDeps({
      submitSessionAnswer: vi.fn(async () => ({
        itemId: ITEM_ID,
        status: 'skipped',
        selectedOptionId: 'skip',
        isCorrect: null,
        correctOptionId: 'a',
        explanation: 'Multiply by 0.10.',
        mistakeTag: null,
        secondsTaken: 8,
        cappedSeconds: 8,
        hasNextItem: true,
        replayed: false,
      })),
    })
    const res = await handleSubmitAnswerRequest(
      deps,
      makeRequest('submit-answer', {
        sessionId: SESSION_ID,
        itemId: ITEM_ID,
        selectedOptionId: 'skip',
      }),
    )
    expect(res.status).toBe(200)
    const body = (await res.json()) as Record<string, unknown>
    expect(body.status).toBe('skipped')
    expect(body.isCorrect).toBeNull()
    expect(body.mistakeTag).toBeNull()
  })

  it('returns replayed:true for idempotent replay on same option', async () => {
    const deps = makeSubmitDeps({
      submitSessionAnswer: vi.fn(async () => ({
        itemId: ITEM_ID,
        status: 'answered',
        selectedOptionId: 'b',
        isCorrect: false,
        correctOptionId: 'a',
        explanation: 'Multiply by 0.10.',
        mistakeTag: 'trap',
        secondsTaken: 14,
        cappedSeconds: 14,
        hasNextItem: true,
        replayed: true,
      })),
    })
    const res = await handleSubmitAnswerRequest(
      deps,
      makeRequest('submit-answer', {
        sessionId: SESSION_ID,
        itemId: ITEM_ID,
        selectedOptionId: 'b',
      }),
    )
    expect(res.status).toBe(200)
    expect(((await res.json()) as Record<string, unknown>).replayed).toBe(true)
  })

  it('maps RPC error codes to exact 404/409 responses', async () => {
    const cases: Array<[string, number, string]> = [
      ['SESSION_NOT_FOUND', 404, 'Session not found.'],
      ['ITEM_NOT_FOUND', 404, 'Question not found.'],
      [
        'ANSWER_ALREADY_SUBMITTED',
        409,
        'A different answer has already been submitted for this question.',
      ],
      ['SESSION_EXPIRED', 409, 'This session has expired.'],
      ['SESSION_DEADLINE_PASSED', 409, 'The deadline for this session has passed.'],
      ['SESSION_NOT_ACTIVE', 409, 'This session is no longer active.'],
      ['ITEM_NOT_SERVED', 409, 'This question is not ready to be answered yet.'],
    ]

    for (const [code, expectedStatus, expectedMsg] of cases) {
      const deps = makeSubmitDeps({
        submitSessionAnswer: vi.fn(async () => {
          throw { message: code }
        }),
      })
      const res = await handleSubmitAnswerRequest(
        deps,
        makeRequest('submit-answer', {
          sessionId: SESSION_ID,
          itemId: ITEM_ID,
          selectedOptionId: 'a',
        }),
      )
      expect(res.status).toBe(expectedStatus)
      expect(await res.json()).toEqual({ error: expectedMsg })
    }
  })

  it('strictly strips any leaked grading keys in mock mode', async () => {
    const deps = makeSubmitDeps({
      submitSessionAnswer: vi.fn(async () => ({
        itemId: ITEM_ID,
        status: 'answered',
        accepted: true,
        hasNextItem: true,
        replayed: false,
        // Simulated upstream bug attempting to leak grading data:
        isCorrect: false,
        correctOptionId: 'a',
        explanation: 'LEAKED_EXPLANATION',
        mistakeTag: 'trap',
        selectedOptionId: 'b',
        secondsTaken: 12,
      })),
    })
    const res = await handleSubmitAnswerRequest(
      deps,
      makeRequest('submit-answer', {
        sessionId: SESSION_ID,
        itemId: ITEM_ID,
        selectedOptionId: 'b',
      }),
    )
    expect(res.status).toBe(200)
    const body = (await res.json()) as Record<string, unknown>
    expect(body).toEqual({
      itemId: ITEM_ID,
      status: 'answered',
      accepted: true,
      hasNextItem: true,
      replayed: false,
    })
    expect(Object.keys(body).sort()).toEqual([
      'accepted',
      'hasNextItem',
      'itemId',
      'replayed',
      'status',
    ])
  })

  it('enforces 60/min rate limit (429)', async () => {
    const rateSpy = vi.fn(async () => false)
    const deps = makeSubmitDeps({ checkAndRecordRateLimit: rateSpy })
    const res = await handleSubmitAnswerRequest(
      deps,
      makeRequest('submit-answer', {
        sessionId: SESSION_ID,
        itemId: ITEM_ID,
        selectedOptionId: 'a',
      }),
    )
    expect(res.status).toBe(429)
    expect(res.headers.get('Retry-After')).toBe('60')
    expect(rateSpy).toHaveBeenCalledWith('user-1', 'submit_answer', 60, 60)
  })
})

describe('next-item handler', () => {
  it('returns served item with strict whitelist stripping answer/tag/explanation/seed', async () => {
    const deps = makeNextDeps()
    const res = await handleNextItemRequest(
      deps,
      makeRequest('next-item', { sessionId: SESSION_ID }),
    )
    expect(res.status).toBe(200)
    const body = (await res.json()) as Record<string, unknown>
    expect(Object.keys(body).sort()).toEqual(['allComplete', 'item'])
    expect(body.allComplete).toBe(false)

    const item = body.item as Record<string, unknown>
    expect(Object.keys(item).sort()).toEqual([
      'difficulty',
      'itemId',
      'options',
      'position',
      'seconds',
      'servedAt',
      'stem',
      'topicSlug',
      'versionId',
    ])
    for (const opt of item.options as Array<Record<string, unknown>>) {
      expect(Object.keys(opt).sort()).toEqual(['id', 'text'])
    }
    expect(JSON.stringify(body)).not.toContain('LEAK')
  })

  it('returns allComplete:true when no items remain', async () => {
    const deps = makeNextDeps({
      serveNextSessionItem: vi.fn(async () => ({ item: null, allComplete: true })),
    })
    const res = await handleNextItemRequest(
      deps,
      makeRequest('next-item', { sessionId: SESSION_ID }),
    )
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ item: null, allComplete: true })
  })

  it('maps SESSION_EXPIRED to 409 and enforces 60/min rate limit (429)', async () => {
    const expiredDeps = makeNextDeps({
      serveNextSessionItem: vi.fn(async () => {
        throw { message: 'SESSION_EXPIRED' }
      }),
    })
    expect(
      (await handleNextItemRequest(expiredDeps, makeRequest('next-item', { sessionId: SESSION_ID })))
        .status,
    ).toBe(409)

    const rateSpy = vi.fn(async () => false)
    const limitedDeps = makeNextDeps({ checkAndRecordRateLimit: rateSpy })
    const limitedRes = await handleNextItemRequest(
      limitedDeps,
      makeRequest('next-item', { sessionId: SESSION_ID }),
    )
    expect(limitedRes.status).toBe(429)
    expect(rateSpy).toHaveBeenCalledWith('user-1', 'next_item', 60, 60)
  })
})

describe('finish-session handler', () => {
  it('returns server summary with strict whitelisting and supports idempotent replay', async () => {
    const deps = makeFinishDeps()
    const first = await handleFinishSessionRequest(
      deps,
      makeRequest('finish-session', { sessionId: SESSION_ID }),
    )
    const second = await handleFinishSessionRequest(
      deps,
      makeRequest('finish-session', { sessionId: SESSION_ID }),
    )
    expect(first.status).toBe(200)
    expect(second.status).toBe(200)

    const body1 = (await first.json()) as Record<string, unknown>
    const body2 = (await second.json()) as Record<string, unknown>
    expect(body1).toEqual(body2)
    expect(JSON.stringify(body1)).not.toContain('SHOULD_NOT_LEAK')
    expect(JSON.stringify(body1)).not.toContain('generatorSeed')
    expect(body1.status).toBe('finished')
    expect(body1.mistakeBreakdown).toEqual({
      wrong_formula: 0,
      calculation_slip: 0,
      misread: 0,
      trap: 1,
    })
  })

  it('maps abandoned/not active to 409 and enforces 20/min rate limit (429)', async () => {
    const inactiveDeps = makeFinishDeps({
      finishPracticeSession: vi.fn(async () => {
        throw { message: 'SESSION_NOT_ACTIVE' }
      }),
    })
    expect(
      (
        await handleFinishSessionRequest(
          inactiveDeps,
          makeRequest('finish-session', { sessionId: SESSION_ID }),
        )
      ).status,
    ).toBe(409)

    const rateSpy = vi.fn(async () => false)
    const limitedDeps = makeFinishDeps({ checkAndRecordRateLimit: rateSpy })
    const limitedRes = await handleFinishSessionRequest(
      limitedDeps,
      makeRequest('finish-session', { sessionId: SESSION_ID }),
    )
    expect(limitedRes.status).toBe(429)
    expect(limitedRes.headers.get('Retry-After')).toBe('60')
    expect(rateSpy).toHaveBeenCalledWith('user-1', 'finish_session', 20, 60)
  })
})
