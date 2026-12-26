// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { MAX_REQUEST_BODY_BYTES } from '../config.ts'
import {
  handleGenerateQuestionRequest,
  type GenerateQuestionDeps,
  type InsertedQuestionRow,
} from '../handler.ts'
import { buildAllowedOrigins } from '../http.ts'

function makeDeps(overrides: Partial<GenerateQuestionDeps> = {}): GenerateQuestionDeps {
  return {
    allowedOrigins: buildAllowedOrigins('https://aptitude-app.pages.dev'),
    verifyUserId: vi.fn(async (auth) => (auth === 'Bearer valid-jwt' ? 'user-1' : null)),
    checkAndRecordRateLimit: vi.fn(async () => true),
    generateSeed: vi.fn(() => 777),
    insertGeneratedQuestion: vi.fn(async (bundle): Promise<InsertedQuestionRow> => ({
      questionId: 'q-100',
      versionId: 'v-200',
      topicSlug: bundle.topicSlug,
      difficulty: bundle.difficulty,
      seconds: bundle.seconds,
      body: bundle.stem,
      options: bundle.options,
      wasDuplicate: false,
    })),
    logError: vi.fn(),
    ...overrides,
  }
}

function makePost(
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  const serialized = typeof body === 'string' ? body : JSON.stringify(body)
  return new Request('https://example.supabase.co/functions/v1/generate-question', {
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

describe('generate-question HTTP handler', () => {
  it('handles CORS preflight for allow-listed origins and blocks unknown origins', async () => {
    const deps = makeDeps()

    const allowedRes = await handleGenerateQuestionRequest(
      deps,
      new Request('https://example.supabase.co/functions/v1/generate-question', {
        method: 'OPTIONS',
        headers: { Origin: 'https://aptitude-app.pages.dev' },
      }),
    )
    expect(allowedRes.status).toBe(204)
    expect(allowedRes.headers.get('Access-Control-Allow-Origin')).toBe(
      'https://aptitude-app.pages.dev',
    )

    const blockedRes = await handleGenerateQuestionRequest(
      deps,
      new Request('https://example.supabase.co/functions/v1/generate-question', {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil.example' },
      }),
    )
    expect(blockedRes.status).toBe(403)
    expect(blockedRes.headers.get('Access-Control-Allow-Origin')).toBeNull()
  })

  it('rejects non-POST methods with 405', async () => {
    const res = await handleGenerateQuestionRequest(
      makeDeps(),
      new Request('https://example.supabase.co/functions/v1/generate-question', {
        method: 'GET',
        headers: { Origin: 'http://localhost:5173' },
      }),
    )
    expect(res.status).toBe(405)
    expect(res.headers.get('Allow')).toBe('POST, OPTIONS')
  })

  it('rejects missing or invalid authorization with 401', async () => {
    const deps = makeDeps()
    const res = await handleGenerateQuestionRequest(
      deps,
      makePost({ topicSlug: 'percentages', difficulty: 'easy' }, { Authorization: 'Bearer bad' }),
    )
    expect(res.status).toBe(401)
    expect(deps.checkAndRecordRateLimit).not.toHaveBeenCalled()
  })

  it('rejects oversized bodies (> 1 KB) with 413', async () => {
    const big = JSON.stringify({
      topicSlug: 'percentages',
      difficulty: 'easy',
      padding: 'x'.repeat(MAX_REQUEST_BODY_BYTES + 100),
    })
    const res = await handleGenerateQuestionRequest(makeDeps(), makePost(big))
    expect(res.status).toBe(413)
  })

  it('rejects malformed JSON, unsupported topicSlug, and invalid difficulty with 400', async () => {
    const deps = makeDeps()
    expect(
      (await handleGenerateQuestionRequest(deps, makePost('{bad'))).status,
    ).toBe(400)
    expect(
      (await handleGenerateQuestionRequest(deps, makePost({ topicSlug: 'unknown', difficulty: 'easy' }))).status,
    ).toBe(400)
    expect(
      (await handleGenerateQuestionRequest(deps, makePost({ topicSlug: 'percentages', difficulty: 'extreme' }))).status,
    ).toBe(400)
  })

  it('returns 429 with Retry-After when rate limited', async () => {
    const deps = makeDeps({
      checkAndRecordRateLimit: vi.fn(async () => false),
    })
    const res = await handleGenerateQuestionRequest(
      deps,
      makePost({ topicSlug: 'percentages', difficulty: 'easy' }),
    )
    expect(res.status).toBe(429)
    expect(res.headers.get('Retry-After')).toBe('60')
    expect(deps.insertGeneratedQuestion).not.toHaveBeenCalled()
  })

  it('ignores client-supplied seed and returns ONLY the whitelisted public payload keys', async () => {
    const generateSeed = vi.fn(() => 99999)
    const deps = makeDeps({ generateSeed })
    const res = await handleGenerateQuestionRequest(
      deps,
      makePost({
        topicSlug: 'discount',
        difficulty: 'medium',
        seed: 123,
        correct: 'hacked',
      }),
    )
    expect(res.status).toBe(200)
    expect(generateSeed).toHaveBeenCalledTimes(1)

    const body = (await res.json()) as Record<string, unknown>
    expect(Object.keys(body).sort()).toEqual([
      'difficulty',
      'options',
      'questionId',
      'seconds',
      'stem',
      'topicSlug',
      'versionId',
    ])
    const options = body.options as Array<Record<string, unknown>>
    expect(options).toHaveLength(4)
    for (const opt of options) {
      expect(Object.keys(opt).sort()).toEqual(['id', 'text'])
    }
  })

  it('returns the STORED stem and options verbatim on duplicate hash (never the fresh shuffle)', async () => {
    const storedStem = 'STORED canonical stem from database'
    const storedOptions = [
      { id: 'a' as const, text: 'STORED-1' },
      { id: 'b' as const, text: 'STORED-2' },
      { id: 'c' as const, text: 'STORED-3' },
      { id: 'd' as const, text: 'STORED-4' },
    ]
    const insertSpy = vi.fn(async (): Promise<InsertedQuestionRow> => ({
      questionId: 'q-stored',
      versionId: 'v-stored',
      topicSlug: 'percentages',
      difficulty: 'easy',
      seconds: 45,
      body: storedStem,
      options: storedOptions,
      wasDuplicate: true,
    }))
    const deps = makeDeps({
      insertGeneratedQuestion: insertSpy,
      maxDuplicateRetries: 3,
    })

    const res = await handleGenerateQuestionRequest(
      deps,
      makePost({ topicSlug: 'percentages', difficulty: 'easy' }),
    )
    expect(res.status).toBe(200)
    expect(insertSpy).toHaveBeenCalledTimes(3)

    const payload = (await res.json()) as Record<string, unknown>
    expect(payload.questionId).toBe('q-stored')
    expect(payload.versionId).toBe('v-stored')
    expect(payload.stem).toBe(storedStem)
    expect(payload.options).toEqual(storedOptions)
  })

  it('hides internal database errors from the client and logs them server-side', async () => {
    const logError = vi.fn()
    const deps = makeDeps({
      insertGeneratedQuestion: vi.fn(async () => {
        throw new Error('SECRET_INTERNAL_PG_DETAIL: role mismatch')
      }),
      logError,
    })

    const res = await handleGenerateQuestionRequest(
      deps,
      makePost({ topicSlug: 'percentages', difficulty: 'easy' }),
    )
    expect(res.status).toBe(500)
    const text = await res.text()
    expect(text).not.toContain('SECRET_INTERNAL_PG_DETAIL')
    expect(JSON.parse(text)).toEqual({ error: 'Unable to generate question.' })
    expect(logError).toHaveBeenCalledWith('generate_question_failed', expect.any(Error))
  })
})
