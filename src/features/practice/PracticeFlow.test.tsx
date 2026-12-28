import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '@/contexts/AuthContext'
import { PracticePage } from '@/pages/PracticePage'
import type { Profile } from '@/types/database'
import type {
  FinishSessionResponse,
  NextItemResponse,
  StartSessionResponse,
  SubmitAnswerResponse,
} from './types'

const TEST_URL = 'https://example-project.supabase.co'
const TEST_KEY = 'sb_publishable_test_key_12345'

const DEMO_PROFILE: Profile = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Student Alpha',
  role: 'student',
  plan: 'free',
  grad_year: 2027,
  target_role: 'Software Engineer',
  org_id: null,
  created_at: '2026-12-13T00:00:00Z',
  updated_at: '2026-12-13T00:00:00Z',
}

const TEN_GENERATORS = [
  {
    slug: 'averages',
    name: 'Averages',
    description: 'Weighted averages, replacement, and combined group means.',
    default_seconds: { easy: 40, medium: 55, hard: 80 },
  },
  {
    slug: 'compound-interest',
    name: 'Compound Interest',
    description: 'Annual compounding, effective rate, and CI vs SI gaps.',
    default_seconds: { easy: 50, medium: 70, hard: 95 },
  },
  {
    slug: 'discount',
    name: 'Discount',
    description: 'Marked price, successive discounts, and net selling price.',
    default_seconds: { easy: 40, medium: 55, hard: 80 },
  },
  {
    slug: 'hcf-and-lcm',
    name: 'HCF & LCM',
    description: 'Divisibility, factor pairs, and remainder word problems.',
    default_seconds: { easy: 45, medium: 65, hard: 90 },
  },
  {
    slug: 'percentages',
    name: 'Percentages',
    description: 'Successive changes, base shifts, and percent equivalence.',
    default_seconds: { easy: 45, medium: 60, hard: 90 },
  },
  {
    slug: 'profit-and-loss',
    name: 'Profit & Loss',
    description: 'Cost price recovery, markup traps, and net margin.',
    default_seconds: { easy: 45, medium: 60, hard: 90 },
  },
  {
    slug: 'ratio-and-proportion',
    name: 'Ratio & Proportion',
    description: 'Shares, scaling mixtures, and proportional changes.',
    default_seconds: { easy: 40, medium: 55, hard: 80 },
  },
  {
    slug: 'simple-interest',
    name: 'Simple Interest',
    description: 'Principal, rate, tenure, and maturity calculations.',
    default_seconds: { easy: 35, medium: 50, hard: 75 },
  },
  {
    slug: 'speed-time-distance',
    name: 'Speed, Time & Distance',
    description: 'Relative motion, average speed traps, and crossings.',
    default_seconds: { easy: 50, medium: 70, hard: 95 },
  },
  {
    slug: 'time-and-work',
    name: 'Time & Work',
    description: 'Combined rates, efficiency ratios, and alternate days.',
    default_seconds: { easy: 50, medium: 70, hard: 95 },
  },
]

interface MockDbState {
  generatorsResult: () => Promise<{ data: unknown; error: unknown }>
  activeSessionRow?: Record<string, unknown> | null
  sessionItemsRows?: Array<Record<string, unknown>>
  questionVersionRow?: Record<string, unknown> | null
}

function createMockClient(state: MockDbState) {
  const selectCalls: Array<{ table: string; columns: string }> = []
  const eqCalls: Array<{ table: string; column: string; value: unknown }> = []

  const session = {
    access_token: 'test-jwt-token',
    user: {
      id: DEMO_PROFILE.id,
      email: 'student@example.com',
      user_metadata: { full_name: DEMO_PROFILE.name },
    },
  } as unknown as Session

  const client = {
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session },
        error: null,
      }),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      })),
    },
    from: vi.fn((table: string) => ({
      select: vi.fn((columns: string) => {
        selectCalls.push({ table, columns })

        if (table === 'profiles') {
          return {
            eq: vi.fn((column: string, value: unknown) => {
              eqCalls.push({ table, column, value })
              return {
                maybeSingle: vi.fn().mockResolvedValue({
                  data: DEMO_PROFILE,
                  error: null,
                }),
              }
            }),
          }
        }

        if (table === 'generators') {
          return {
            eq: vi.fn((column: string, value: unknown) => {
              eqCalls.push({ table, column, value })
              throw new Error(
                `Unexpected filter on ungranted generators column: ${column}`,
              )
            }),
            order: vi.fn(() => state.generatorsResult()),
          }
        }

        if (table === 'practice_sessions') {
          return {
            eq: vi.fn((col1: string, val1: unknown) => {
              eqCalls.push({ table, column: col1, value: val1 })
              return {
                eq: vi.fn((col2: string, val2: unknown) => {
                  eqCalls.push({ table, column: col2, value: val2 })
                  return {
                    order: vi.fn(() => ({
                      limit: vi.fn(() => ({
                        maybeSingle: vi.fn().mockResolvedValue({
                          data: state.activeSessionRow ?? null,
                          error: null,
                        }),
                      })),
                    })),
                  }
                }),
              }
            }),
          }
        }

        if (table === 'session_items') {
          return {
            eq: vi.fn((column: string, value: unknown) => {
              eqCalls.push({ table, column, value })
              return {
                order: vi.fn().mockResolvedValue({
                  data: state.sessionItemsRows ?? [],
                  error: null,
                }),
              }
            }),
          }
        }

        if (table === 'question_versions') {
          return {
            eq: vi.fn((column: string, value: unknown) => {
              eqCalls.push({ table, column, value })
              return {
                maybeSingle: vi.fn().mockResolvedValue({
                  data: state.questionVersionRow ?? null,
                  error: null,
                }),
              }
            }),
          }
        }

        throw new Error(`Unexpected table queried: ${table}`)
      }),
    })),
  }

  return {
    client: client as unknown as SupabaseClient,
    selectCalls,
    eqCalls,
  }
}

function renderPractice(client: SupabaseClient) {
  return render(
    <AuthProvider client={client}>
      <PracticePage client={client} />
    </AuthProvider>,
  )
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', TEST_URL)
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', TEST_KEY)
})

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('PracticeFlow', () => {
  it('shows static loading skeletons with no pulse animation, then renders 10 quant topics from generators', async () => {
    let resolveGenerators!: (val: { data: unknown; error: unknown }) => void
    const generatorsPromise = new Promise<{ data: unknown; error: unknown }>(
      (resolve) => {
        resolveGenerators = resolve
      },
    )

    const { client, selectCalls, eqCalls } = createMockClient({
      generatorsResult: () => generatorsPromise,
    })

    const { container } = renderPractice(client)

    expect(
      await screen.findByLabelText('Loading quantitative topics'),
    ).toBeInTheDocument()
    expect(container.querySelector('.animate-pulse')).toBeNull()

    await act(async () => {
      resolveGenerators({ data: TEN_GENERATORS, error: null })
    })

    expect(await screen.findByText('Percentages')).toBeInTheDocument()
    expect(screen.getByText('Time & Work')).toBeInTheDocument()
    expect(screen.getByText('HCF & LCM')).toBeInTheDocument()

    const quantStartButtons = screen.getAllByRole('button', {
      name: /Start practice/i,
    })
    // Appears once inside "All" tab (10 active quant cards)
    expect(quantStartButtons).toHaveLength(10)

    // Verify explicit column projection and never '*', answer_keys, or ungranted is_active
    const genSelect = selectCalls.find((c) => c.table === 'generators')
    expect(genSelect?.columns).toBe('slug, name, description, default_seconds')
    expect(genSelect?.columns).not.toContain('is_active')
    expect(eqCalls.some((c) => c.table === 'generators')).toBe(false)
    expect(selectCalls.some((c) => c.table === 'answer_keys')).toBe(false)
    expect(selectCalls.some((c) => c.columns.includes('*'))).toBe(false)
  })

  it('shows empty state when no active quant generators exist', async () => {
    const { client } = createMockClient({
      generatorsResult: async () => ({ data: [], error: null }),
    })

    renderPractice(client)

    expect(
      await screen.findByText('No quantitative topics available'),
    ).toBeInTheDocument()
  })

  it('shows friendly error-with-retry on catalog load failure and recovers on retry', async () => {
    const user = userEvent.setup()
    let calls = 0
    const { client } = createMockClient({
      generatorsResult: async () => {
        calls += 1
        if (calls === 1) {
          return {
            data: null,
            error: { message: 'postgres relation generators missing' },
          }
        }
        return { data: TEN_GENERATORS, error: null }
      },
    })

    renderPractice(client)

    expect(
      await screen.findByText(
        "We couldn't load quantitative topics right now. Please try again.",
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText(/postgres|relation/i)).toBeNull()

    await user.click(screen.getByRole('button', { name: /Retry/i }))
    expect(await screen.findByText('Percentages')).toBeInTheDocument()
    expect(calls).toBe(2)
  })

  it('runs full session: setup -> zero leak -> time up still submits -> mistake chip -> next-item -> skip (no chip) -> summary', async () => {
    const user = userEvent.setup()
    const pastServedAt = new Date(Date.now() - 65_000).toISOString()
    const freshServedAt = new Date(Date.now()).toISOString()

    const startPayload: StartSessionResponse = {
      sessionId: 'sess-1',
      mode: 'practice',
      topicSlug: 'percentages',
      difficulty: 'hard',
      totalQuestions: 2,
      startedAt: pastServedAt,
      deadlineAt: new Date(Date.now() + 3600_000).toISOString(),
      currentItem: {
        itemId: 'item-1',
        position: 1,
        versionId: 'ver-1',
        topicSlug: 'percentages',
        difficulty: 'hard',
        seconds: 45,
        stem: 'A price rises by 20% and then falls by 20%. What is the net change?',
        options: [
          { id: 'a', text: '0% change' },
          { id: 'b', text: '4% decrease' },
          { id: 'c', text: '4% increase' },
          { id: 'd', text: '2% decrease' },
        ],
        servedAt: pastServedAt,
      },
    }

    const submitWrongPayload: SubmitAnswerResponse = {
      itemId: 'item-1',
      status: 'answered',
      selectedOptionId: 'a',
      isCorrect: false,
      correctOptionId: 'b',
      explanation: '100 -> 120 -> 96, which is a 4% net decrease.',
      mistakeTag: 'trap',
      secondsTaken: 65,
      cappedSeconds: 65,
      hasNextItem: true,
      replayed: false,
    }

    const nextPayload: NextItemResponse = {
      allComplete: false,
      item: {
        itemId: 'item-2',
        position: 2,
        versionId: 'ver-2',
        topicSlug: 'percentages',
        difficulty: 'hard',
        seconds: 60,
        stem: 'What is 15% of 240?',
        options: [
          { id: 'a', text: '32' },
          { id: 'b', text: '34' },
          { id: 'c', text: '36' },
          { id: 'd', text: '38' },
        ],
        servedAt: freshServedAt,
      },
    }

    const submitSkipPayload: SubmitAnswerResponse = {
      itemId: 'item-2',
      status: 'skipped',
      selectedOptionId: 'skip',
      isCorrect: null,
      correctOptionId: 'c',
      explanation: '10% is 24 and 5% is 12, so 15% is 36.',
      mistakeTag: null,
      secondsTaken: 12,
      cappedSeconds: 12,
      hasNextItem: false,
      replayed: false,
    }

    const finishPayload: FinishSessionResponse = {
      sessionId: 'sess-1',
      mode: 'practice',
      topicSlug: 'percentages',
      difficulty: 'hard',
      status: 'finished',
      startedAt: pastServedAt,
      finishedAt: freshServedAt,
      totalQuestions: 2,
      answeredCount: 1,
      correctCount: 0,
      wrongCount: 1,
      skippedCount: 1,
      unansweredCount: 0,
      scorePct: 0,
      totalSeconds: 77,
      totalCappedSeconds: 77,
      mistakeBreakdown: {
        wrong_formula: 0,
        calculation_slip: 0,
        misread: 0,
        trap: 1,
      },
      items: [
        {
          itemId: 'item-1',
          position: 1,
          versionId: 'ver-1',
          stem: startPayload.currentItem.stem,
          options: startPayload.currentItem.options,
          difficulty: 'hard',
          defaultSeconds: 45,
          status: 'answered',
          selectedOptionId: 'a',
          isCorrect: false,
          correctOptionId: 'b',
          explanation: submitWrongPayload.explanation,
          mistakeTag: 'trap',
          secondsTaken: 65,
          cappedSeconds: 65,
        },
        {
          itemId: 'item-2',
          position: 2,
          versionId: 'ver-2',
          stem: nextPayload.item!.stem,
          options: nextPayload.item!.options,
          difficulty: 'hard',
          defaultSeconds: 60,
          status: 'skipped',
          selectedOptionId: 'skip',
          isCorrect: null,
          correctOptionId: 'c',
          explanation: submitSkipPayload.explanation,
          mistakeTag: null,
          secondsTaken: 12,
          cappedSeconds: 12,
        },
      ],
    }

    let submitAttempts = 0
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      async (input, init) => {
        const url = String(input)
        const body = init?.body ? JSON.parse(String(init.body)) : {}

        if (url.endsWith('/start-session')) {
          expect(body).toEqual({
            topicSlug: 'percentages',
            difficulty: 'hard',
            mode: 'practice',
            questionCount: 10,
          })
          return jsonResponse(startPayload)
        }
        if (url.endsWith('/submit-answer')) {
          if (body.itemId === 'item-1') {
            submitAttempts += 1
            if (submitAttempts === 1) {
              return jsonResponse({ error: 'internal sql oops' }, 500)
            }
            expect(body).toEqual({
              sessionId: 'sess-1',
              itemId: 'item-1',
              selectedOptionId: 'a',
            })
            return jsonResponse(submitWrongPayload)
          }
          expect(body).toEqual({
            sessionId: 'sess-1',
            itemId: 'item-2',
            selectedOptionId: 'skip',
          })
          return jsonResponse(submitSkipPayload)
        }
        if (url.endsWith('/next-item')) {
          expect(body).toEqual({ sessionId: 'sess-1' })
          return jsonResponse(nextPayload)
        }
        if (url.endsWith('/finish-session')) {
          expect(body).toEqual({ sessionId: 'sess-1' })
          return jsonResponse(finishPayload)
        }
        throw new Error(`Unexpected fetch URL: ${url}`)
      },
    )

    const { client } = createMockClient({
      generatorsResult: async () => ({ data: TEN_GENERATORS, error: null }),
    })

    renderPractice(client)

    // Pick Percentages card and configure Hard + 10 questions
    const percentagesHeading = await screen.findByText('Percentages')
    const percentagesCard = percentagesHeading.closest('[data-slot="card"]')!
    await user.click(
      within(percentagesCard as HTMLElement).getByRole('button', {
        name: /Start practice/i,
      }),
    )

    const dialog = await screen.findByRole('dialog')
    expect(
      within(dialog).getByText(
        /Starting a new session replaces any active practice session/i,
      ),
    ).toBeInTheDocument()

    await user.click(within(dialog).getByRole('radio', { name: /Hard/i }))
    await user.click(
      within(dialog).getByRole('radio', { name: /10 questions/i }),
    )
    await user.click(
      within(dialog).getByRole('button', { name: /^Start practice$/i }),
    )

    // Question 1 rendered with time already expired -> still allows selection & submit
    expect(await screen.findByText('Question 1 of 2')).toBeInTheDocument()
    expect(
      screen.getByText("Time's up for this question"),
    ).toBeInTheDocument()

    // Zero pre-submit answer/explanation/mistake tag leakage
    expect(screen.queryByText(/4% net decrease/i)).toBeNull()
    expect(screen.queryByText('Trap option')).toBeNull()
    expect(screen.queryByText('Correct answer')).toBeNull()

    // Semantic fieldset + radio group with keyboard accessibility
    const radioA = screen.getByRole('radio', { name: /0% change/i })
    const radioB = screen.getByRole('radio', { name: /4% decrease/i })
    await user.click(radioA)
    expect(radioA).toBeChecked()
    await user.keyboard('{ArrowDown}')
    expect(radioB).toBeChecked()
    await user.keyboard('{ArrowUp}')
    expect(radioA).toBeChecked()

    // Submit fails once -> shows friendly error and preserves selection
    const submitBtn = screen.getByRole('button', { name: /Submit answer/i })
    expect(submitBtn).toBeEnabled()
    await user.click(submitBtn)

    expect(
      await screen.findByText(
        "We couldn't submit your answer right now. Please try again.",
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText(/internal sql oops/i)).toBeNull()
    expect(radioA).toBeChecked()

    // Retry succeeds -> shows Incorrect, explanation, MistakeTagChip
    await user.click(screen.getByRole('button', { name: /Retry/i }))
    expect(await screen.findByText('Incorrect')).toBeInTheDocument()
    expect(screen.getByText('Trap option')).toBeInTheDocument()
    expect(
      screen.getByText('100 -> 120 -> 96, which is a 4% net decrease.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Time taken: 1m 5s')).toBeInTheDocument()

    // Advance via next-item
    await user.click(screen.getByRole('button', { name: /Next question/i }))
    expect(await screen.findByText('Question 2 of 2')).toBeInTheDocument()

    // Skip question -> neutral Skipped feedback with ZERO mistake chip
    await user.click(screen.getByRole('button', { name: /Skip question/i }))
    expect(await screen.findByText('Skipped')).toBeInTheDocument()
    expect(screen.queryByText('Trap option')).toBeNull()
    expect(screen.queryByText('Wrong formula')).toBeNull()
    expect(screen.queryByText('Calculation slip')).toBeNull()
    expect(screen.queryByText('Misread')).toBeNull()

    // Finish & view summary
    await user.click(
      screen.getByRole('button', { name: /Finish & view summary/i }),
    )
    expect(await screen.findByText('Session summary')).toBeInTheDocument()
    expect(screen.getByText('0%')).toBeInTheDocument()
    expect(screen.getByText('Mistake DNA breakdown')).toBeInTheDocument()
    expect(screen.getAllByText('Trap option')).toHaveLength(2)
    expect(
      screen.getByRole('button', { name: /Practice again/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Back to topics/i }),
    ).toBeInTheDocument()

    expect(fetchSpy).toHaveBeenCalledTimes(6)
  })

  it('resumes an active session with a served item without calling next-item', async () => {
    const user = userEvent.setup()
    const servedAt = new Date(Date.now() - 10_000).toISOString()
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    const { client, selectCalls } = createMockClient({
      generatorsResult: async () => ({ data: TEN_GENERATORS, error: null }),
      activeSessionRow: {
        id: 'active-sess-1',
        mode: 'practice',
        topic_id: 'topic-1',
        difficulty: 'medium',
        question_count: 5,
        started_at: servedAt,
        deadline_at: new Date(Date.now() + 3600_000).toISOString(),
        status: 'active',
      },
      sessionItemsRows: [
        {
          id: 'item-1',
          session_id: 'active-sess-1',
          position: 1,
          version_id: 'ver-1',
          served_at: servedAt,
          status: 'answered',
        },
        {
          id: 'item-2',
          session_id: 'active-sess-1',
          position: 2,
          version_id: 'ver-2',
          served_at: servedAt,
          status: 'served',
        },
      ],
      questionVersionRow: {
        id: 'ver-2',
        body: 'Resumed question stem?',
        options: [
          { id: 'a', text: 'Alpha' },
          { id: 'b', text: 'Beta' },
          { id: 'c', text: 'Gamma' },
          { id: 'd', text: 'Delta' },
        ],
        difficulty: 'medium',
        seconds: 60,
      },
    })

    renderPractice(client)

    expect(
      await screen.findByText('Continue your active session'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Resume session/i }))

    expect(await screen.findByText('Resumed question stem?')).toBeInTheDocument()
    expect(screen.getByText('Question 2 of 5')).toBeInTheDocument()
    expect(fetchSpy).not.toHaveBeenCalled()

    // Ensure session_items query never asks for answer/timing columns
    const itemSelect = selectCalls.find((c) => c.table === 'session_items')
    expect(itemSelect?.columns).toBe(
      'id, session_id, position, version_id, served_at, status',
    )
    expect(itemSelect?.columns).not.toMatch(
      /is_correct|seconds_taken|capped_seconds|mistake_tag|selected_option_id|answered_at/,
    )
  })

  it('shows Continue to Question X for a pending item and calls next-item on click', async () => {
    const user = userEvent.setup()
    const startedAt = new Date(Date.now() - 20_000).toISOString()

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({
        allComplete: false,
        item: {
          itemId: 'item-2',
          position: 2,
          versionId: 'ver-2',
          topicSlug: 'discount',
          difficulty: 'easy',
          seconds: 40,
          stem: 'Next pending question loaded?',
          options: [
            { id: 'a', text: 'Yes' },
            { id: 'b', text: 'No' },
            { id: 'c', text: 'Maybe' },
            { id: 'd', text: 'Unknown' },
          ],
          servedAt: new Date().toISOString(),
        },
      }),
    )

    const { client } = createMockClient({
      generatorsResult: async () => ({ data: TEN_GENERATORS, error: null }),
      activeSessionRow: {
        id: 'pending-sess-1',
        mode: 'practice',
        topic_id: 'topic-1',
        difficulty: 'easy',
        question_count: 5,
        started_at: startedAt,
        deadline_at: new Date(Date.now() + 3600_000).toISOString(),
        status: 'active',
      },
      sessionItemsRows: [
        {
          id: 'item-1',
          session_id: 'pending-sess-1',
          position: 1,
          version_id: 'ver-1',
          served_at: startedAt,
          status: 'answered',
        },
        {
          id: 'item-2',
          session_id: 'pending-sess-1',
          position: 2,
          version_id: 'ver-2',
          served_at: null,
          status: 'pending',
        },
      ],
    })

    renderPractice(client)

    const continueBtn = await screen.findByRole('button', {
      name: /Continue to Question 2/i,
    })
    await user.click(continueBtn)

    expect(
      await screen.findByText('Next pending question loaded?'),
    ).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(String(fetchSpy.mock.calls[0][0])).toMatch(/\/next-item$/)
  })

  it('shows View summary when all items are complete and ignores sessions older than 24h', async () => {
    const user = userEvent.setup()
    const recentAt = new Date(Date.now() - 10_000).toISOString()

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({
        sessionId: 'complete-sess-1',
        mode: 'practice',
        topicSlug: 'averages',
        difficulty: 'medium',
        status: 'finished',
        startedAt: recentAt,
        finishedAt: new Date().toISOString(),
        totalQuestions: 1,
        answeredCount: 1,
        correctCount: 1,
        wrongCount: 0,
        skippedCount: 0,
        unansweredCount: 0,
        scorePct: 100,
        totalSeconds: 22,
        totalCappedSeconds: 22,
        mistakeBreakdown: {
          wrong_formula: 0,
          calculation_slip: 0,
          misread: 0,
          trap: 0,
        },
        items: [],
      }),
    )

    const { client: completeClient } = createMockClient({
      generatorsResult: async () => ({ data: TEN_GENERATORS, error: null }),
      activeSessionRow: {
        id: 'complete-sess-1',
        mode: 'practice',
        topic_id: 'topic-1',
        difficulty: 'medium',
        question_count: 1,
        started_at: recentAt,
        deadline_at: new Date(Date.now() + 3600_000).toISOString(),
        status: 'active',
      },
      sessionItemsRows: [
        {
          id: 'item-1',
          session_id: 'complete-sess-1',
          position: 1,
          version_id: 'ver-1',
          served_at: recentAt,
          status: 'answered',
        },
      ],
    })

    renderPractice(completeClient)
    await user.click(
      await screen.findByRole('button', { name: /View summary/i }),
    )
    expect(await screen.findByText('100%')).toBeInTheDocument()

    cleanup()

    // Now test stale session (> 24h)
    const staleAt = new Date(Date.now() - 25 * 3600 * 1000).toISOString()
    const { client: staleClient } = createMockClient({
      generatorsResult: async () => ({ data: TEN_GENERATORS, error: null }),
      activeSessionRow: {
        id: 'stale-sess-1',
        mode: 'practice',
        topic_id: 'topic-1',
        difficulty: 'medium',
        question_count: 5,
        started_at: staleAt,
        deadline_at: null,
        status: 'active',
      },
      sessionItemsRows: [],
    })

    renderPractice(staleClient)
    expect(await screen.findByText('Percentages')).toBeInTheDocument()
    expect(screen.queryByText('Continue your active session')).toBeNull()
  })
})
