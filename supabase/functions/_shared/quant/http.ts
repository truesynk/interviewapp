import {
  DEFAULT_ALLOWED_ORIGINS,
  MAX_REQUEST_BODY_BYTES,
} from './config.ts'
import { isDifficulty, isQuantTopicSlug } from './registry.ts'
import type { Difficulty, QuantTopicSlug } from './types.ts'

export interface ValidatedGenerateRequest {
  topicSlug: QuantTopicSlug
  difficulty: Difficulty
}

export type ParseRequestResult =
  | { ok: true; value: ValidatedGenerateRequest }
  | { ok: false; status: 400 | 413; error: string }

function normalizeOrigin(origin: string): string | null {
  const trimmed = origin.trim().replace(/\/+$/, '')
  if (!trimmed || trimmed === '*') return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    return parsed.origin
  } catch {
    return null
  }
}

export function buildAllowedOrigins(envOrigin?: string | null): ReadonlySet<string> {
  const allowed = new Set<string>(DEFAULT_ALLOWED_ORIGINS)
  if (!envOrigin) return allowed

  for (const part of envOrigin.split(',')) {
    const normalized = normalizeOrigin(part)
    if (normalized) {
      allowed.add(normalized)
    }
  }
  return allowed
}

export function isOriginAllowed(
  requestOrigin: string | null,
  allowedOrigins: ReadonlySet<string>,
): boolean {
  if (!requestOrigin) return true
  const normalized = normalizeOrigin(requestOrigin)
  return normalized !== null && allowedOrigins.has(normalized)
}

export function buildCorsHeaders(
  requestOrigin: string | null,
  allowedOrigins: ReadonlySet<string>,
): Record<string, string> {
  const base: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }

  if (requestOrigin) {
    const normalized = normalizeOrigin(requestOrigin)
    if (normalized && allowedOrigins.has(normalized)) {
      base['Access-Control-Allow-Origin'] = normalized
    }
  }

  return base
}

export async function readBodyWithByteLimit(
  request: Request,
  maxBytes: number = MAX_REQUEST_BODY_BYTES,
): Promise<{ ok: true; text: string; byteLength: number } | { ok: false; status: 413; error: string }> {
  const contentLengthHeader = request.headers.get('content-length')
  if (contentLengthHeader) {
    const parsedLen = Number.parseInt(contentLengthHeader, 10)
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      return { ok: false, status: 413, error: 'Request body is too large.' }
    }
  }

  if (!request.body) {
    return { ok: true, text: '', byteLength: 0 }
  }

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => {})
        return { ok: false, status: 413, error: 'Request body is too large.' }
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }

  const combined = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    combined.set(chunk, offset)
    offset += chunk.byteLength
  }

  return {
    ok: true,
    text: new TextDecoder().decode(combined),
    byteLength: total,
  }
}

/**
 * Validates raw JSON input strictly: enforces byte limit, object shape,
 * allow-listed topicSlug, and enum-checked difficulty.
 * Ignores any client-supplied seed, answer, explanation, or mistake_tags.
 */
export function parseAndValidateGenerateRequest(
  rawBody: string,
  byteLength?: number,
): ParseRequestResult {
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
    return { ok: false, status: 400, error: 'Request body must be a JSON object.' }
  }

  const record = parsed as Record<string, unknown>

  if (!isQuantTopicSlug(record.topicSlug)) {
    return { ok: false, status: 400, error: 'Unsupported topic.' }
  }

  if (!isDifficulty(record.difficulty)) {
    return { ok: false, status: 400, error: 'Unsupported difficulty.' }
  }

  return {
    ok: true,
    value: {
      topicSlug: record.topicSlug,
      difficulty: record.difficulty,
    },
  }
}

export function buildJsonResponse(
  status: number,
  body: unknown,
  corsHeaders: Record<string, string>,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  })
}

export function buildErrorResponse(
  status: number,
  message: string,
  corsHeaders: Record<string, string>,
  extraHeaders?: Record<string, string>,
): Response {
  return buildJsonResponse(status, { error: message }, corsHeaders, extraHeaders)
}
