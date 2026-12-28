import { createClient } from 'jsr:@supabase/supabase-js@2'
import { buildAllowedOrigins } from '../_shared/quant/http.ts'
import { handleSubmitAnswerRequest } from '../_shared/sessions/handlers.ts'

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

function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader) return null
  const match = authHeader.match(/^Bearer\s+(.+)$/i)
  if (!match) return null
  const token = match[1].trim()
  return token.length > 0 ? token : null
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('submit_answer_misconfigured: missing required Supabase env vars')
    return new Response(
      JSON.stringify({ error: 'Unable to submit answer.' }),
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

  return await handleSubmitAnswerRequest(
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
      async submitSessionAnswer(userId, sessionId, itemId, selectedOptionId) {
        const { data, error } = await adminClient.rpc(
          'submit_session_answer',
          {
            p_user_id: userId,
            p_session_id: sessionId,
            p_item_id: itemId,
            p_selected_option_id: selectedOptionId,
          },
        )
        if (error) throw error
        return data
      },
      logError(context, error) {
        console.error(`[submit-answer] ${context}`, error)
      },
    },
    request,
  )
})
