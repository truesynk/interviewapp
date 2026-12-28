import { createClient } from 'jsr:@supabase/supabase-js@2'
import { buildAllowedOrigins } from '../_shared/quant/http.ts'
import type { PublicQuestionOption } from '../_shared/quant/types.ts'
import { handleStartSessionRequest } from '../_shared/sessions/handlers.ts'
import type { InsertedSessionQuestionRow } from '../_shared/sessions/types.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SUPABASE_PUBLISHABLE_KEY =
  Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ??
  Deno.env.get('SUPABASE_ANON_KEY') ??
  ''
const SUPABASE_SERVICE_ROLE_KEY =
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ??
  Deno.env.get('SUPABASE_SECRET_KEY') ??
  ''
const ALLOWED_ORIGINS = buildAllowedOrigins(Deno.env.get('ALLOWED_ORIGIN'))

function generateServerSeed(): number {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return (buf[0] & 0x7fffffff) || 1
}

function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader) return null
  const match = authHeader.match(/^Bearer\s+(.+)$/i)
  if (!match) return null
  const token = match[1].trim()
  return token.length > 0 ? token : null
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('start_session_misconfigured: missing required Supabase env vars')
    return new Response(
      JSON.stringify({ error: 'Unable to start session.' }),
      {
        status: 500,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      },
    )
  }

  const userClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  return await handleStartSessionRequest(
    {
      allowedOrigins: ALLOWED_ORIGINS,
      async verifyUserId(authHeader) {
        const token = extractBearerToken(authHeader)
        if (!token) return null
        const { data, error } = await userClient.auth.getUser(token)
        if (error || !data.user) return null
        return data.user.id
      },
      async checkAndRecordRateLimit(userId, bucket, limit, windowSeconds) {
        const { data, error } = await adminClient.rpc(
          'check_and_record_session_rate',
          {
            p_user_id: userId,
            p_bucket: bucket,
            p_limit: limit,
            p_window_seconds: windowSeconds,
          },
        )
        if (error) throw error
        return Boolean(data)
      },
      async consumeDailyGenerationBudget(userId, amount, dailyLimit) {
        const { data, error } = await adminClient.rpc(
          'consume_daily_generation_budget',
          {
            p_user_id: userId,
            p_amount: amount,
            p_daily_limit: dailyLimit,
          },
        )
        if (error) throw error
        return Boolean(data)
      },
      generateSeed: generateServerSeed,
      async insertGeneratedQuestion(bundle): Promise<InsertedSessionQuestionRow> {
        const { data, error } = await adminClient.rpc(
          'insert_generated_question',
          {
            p_generator_slug: bundle.topicSlug,
            p_body: bundle.stem,
            p_options: bundle.options,
            p_difficulty: bundle.difficulty,
            p_seconds: bundle.seconds,
            p_hash: bundle.hash,
            p_correct: {
              option_id: bundle.correctOptionId,
              value: bundle.correctValue,
            },
            p_explanation: bundle.explanation,
            p_mistake_tags: bundle.mistakeTags,
            p_generator_seed: bundle.seed,
          },
        )
        if (error) throw error
        const row = Array.isArray(data) ? data[0] : data
        if (!row) {
          throw new Error('insert_generated_question returned no row')
        }
        return {
          questionId: String(row.question_id),
          versionId: String(row.version_id),
          topicSlug: row.topic_slug,
          difficulty: row.difficulty,
          seconds: Number(row.seconds),
          body: String(row.body),
          options: row.options as PublicQuestionOption[],
          wasDuplicate: Boolean(row.was_duplicate),
        }
      },
      async createPracticeSession(userId, topicSlug, difficulty, versionIds) {
        const { data, error } = await adminClient.rpc(
          'create_practice_session',
          {
            p_user_id: userId,
            p_topic_slug: topicSlug,
            p_difficulty: difficulty,
            p_version_ids: versionIds,
          },
        )
        if (error) throw error
        return data
      },
      logError(context, error) {
        console.error(`[start-session] ${context}`, error)
      },
    },
    request,
  )
})
