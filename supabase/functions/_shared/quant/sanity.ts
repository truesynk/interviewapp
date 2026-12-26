import type { InternalGeneratedQuestion } from './types.ts'

export const MIN_SANITY_PASSING_DISTRACTORS = 2

export interface SanityCheckResult {
  ok: boolean
  reason?: string
}

/**
 * Extracts the primary numeric magnitude (with optional leading minus sign)
 * from a formatted MCQ option string such as "₹1,035", "20 m/s", "9% loss", or "45 years".
 */
export function extractOptionNumber(text: string): number | null {
  const cleaned = text.replace(/,/g, '')
  const match = cleaned.match(/-?\d+(?:\.\d+)?/)
  if (!match) return null
  const num = Number(match[0])
  return Number.isFinite(num) ? num : null
}

function parseSignedOutcome(text: string): number | null {
  const trimmed = text.trim().toLowerCase()
  if (trimmed.includes('no change') || trimmed.includes('no profit, no loss')) {
    return 0
  }
  const num = extractOptionNumber(text)
  if (num === null) return null
  if (trimmed.includes('decrease') || trimmed.includes('loss')) {
    return -Math.abs(num)
  }
  return num
}

/**
 * Validates one wrong option against per-topic domain sanity bounds.
 * Ensures wrong options stay realistic (e.g. working together < fastest worker,
 * rising-average newcomer > old average, pipe-with-drain > inlet alone,
 * realistic truck/train speeds in m/s).
 */
export function evaluateDistractorSanity(
  question: InternalGeneratedQuestion,
  optionText: string,
): SanityCheckResult {
  const c = question.crossCheck
  const variant = String(c.variant ?? '')
  const num = extractOptionNumber(optionText)

  switch (question.topicSlug) {
    case 'percentages': {
      if (variant === 'easy_inc') {
        const base = Number(c.base)
        if (num === null || num <= base || num > base * 2) {
          return {
            ok: false,
            reason: `Percentages easy option ${optionText} must be in (${base}, ${base * 2}]`,
          }
        }
        return { ok: true }
      }
      if (variant === 'medium_reverse') {
        const finalVal = Number(c.finalNum) / Number(c.finalDen)
        if (num === null || num <= 0 || num >= finalVal) {
          return {
            ok: false,
            reason: `Percentages reverse option ${optionText} must be in (0, ${finalVal})`,
          }
        }
        return { ok: true }
      }
      const signed = parseSignedOutcome(optionText)
      if (signed === null || signed <= -100 || signed >= 100) {
        return { ok: false, reason: `Net change ${optionText} out of (-100, 100)` }
      }
      return { ok: true }
    }

    case 'profit-and-loss': {
      if (variant === 'easy_sp') {
        const cp = Number(c.cp)
        if (num === null || num <= cp || num > cp * 2) {
          return {
            ok: false,
            reason: `Selling price at profit ${optionText} must be in (${cp}, ${cp * 2}]`,
          }
        }
        return { ok: true }
      }
      if (variant === 'medium_cp') {
        const sp = Number(c.spNum) / Number(c.spDen)
        if (num === null || num <= 0 || num >= sp) {
          return {
            ok: false,
            reason: `Cost price at profit ${optionText} must be in (0, ${sp})`,
          }
        }
        return { ok: true }
      }
      const signed = parseSignedOutcome(optionText)
      if (signed === null || signed <= -100 || signed >= 100) {
        return { ok: false, reason: `Profit/loss % ${optionText} out of (-100, 100)` }
      }
      return { ok: true }
    }

    case 'discount': {
      if (variant === 'easy_sp') {
        const mp = Number(c.mp)
        if (num === null || num <= 0 || num >= mp) {
          return {
            ok: false,
            reason: `Discounted SP ${optionText} must be in (0, ${mp})`,
          }
        }
        return { ok: true }
      }
      if (variant === 'medium_successive') {
        const d1 = Number(c.d1)
        const d2 = Number(c.d2)
        if (num === null || num < Math.min(d1, d2) || num >= 100 || num > d1 + d2) {
          return {
            ok: false,
            reason: `Equivalent discount ${optionText} must be in [${Math.min(d1, d2)}, ${d1 + d2}] and < 100`,
          }
        }
        return { ok: true }
      }
      if (/markup/i.test(optionText)) {
        return { ok: false, reason: `Discount hard option must not use markup label: ${optionText}` }
      }
      const trimmed = optionText.trim().toLowerCase()
      if (/^0%\s*(profit|loss)/.test(trimmed)) {
        return { ok: false, reason: `Zero net change must not emit 0% profit/loss: ${optionText}` }
      }
      const signed = parseSignedOutcome(optionText)
      if (signed === null || signed <= -100 || signed >= 100) {
        return { ok: false, reason: `Discount net % ${optionText} out of (-100, 100)` }
      }
      return { ok: true }
    }

    case 'simple-interest': {
      if (variant === 'easy_si') {
        const p = Number(c.p)
        const si = Number(c.siNum) / Number(c.siDen)
        if (num === null || num <= 0 || num >= p + si) {
          return {
            ok: false,
            reason: `Simple interest option ${optionText} must be in (0, ${p + si})`,
          }
        }
        return { ok: true }
      }
      if (variant === 'medium_principal') {
        const amount = Number(c.amountNum) / Number(c.amountDen)
        if (num === null || num <= 0 || num >= amount) {
          return {
            ok: false,
            reason: `Original principal ${optionText} must be in (0, ${amount})`,
          }
        }
        return { ok: true }
      }
      const t1 = Number(c.t1)
      const k2 = Number(c.k2)
      if (num === null || num <= t1 || num > t1 * k2 * 3) {
        return {
          ok: false,
          reason: `Simple interest growth years ${optionText} must exceed ${t1}`,
        }
      }
      return { ok: true }
    }

    case 'compound-interest': {
      const p = Number(c.p)
      if (num === null || num <= 0 || num > p * 2) {
        return {
          ok: false,
          reason: `Compound interest option ${optionText} must be in (0, ${p * 2}]`,
        }
      }
      return { ok: true }
    }

    case 'ratio-and-proportion': {
      if (variant === 'easy_split') {
        const total = Number(c.total)
        if (num === null || num <= total / 5 || num >= total) {
          return {
            ok: false,
            reason: `Ratio share ${optionText} must be in (${total / 5}, ${total})`,
          }
        }
        return { ok: true }
      }
      if (variant === 'medium_chain') {
        const parts = optionText.trim().split(':').map((s) => Number(s.trim()))
        if (parts.length !== 2 || parts.some((v) => !Number.isInteger(v) || v <= 0)) {
          return { ok: false, reason: `Ratio ${optionText} must be a positive a:b ratio` }
        }
        return { ok: true }
      }
      const y = Number(c.y)
      const k = Number(c.k)
      if (num === null || num <= 0 || num > (y + k) * 2) {
        return {
          ok: false,
          reason: `Original ratio number ${optionText} must be in (0, ${(y + k) * 2}]`,
        }
      }
      return { ok: true }
    }

    case 'averages': {
      if (variant === 'easy_missing') {
        const known = [Number(c.n1), Number(c.n2), Number(c.n3), Number(c.n4)]
        const totalAvg = Number(c.totalAvg)
        if (
          num === null ||
          num <= 0 ||
          num > totalAvg * 2 ||
          known.includes(num)
        ) {
          return {
            ok: false,
            reason: `Missing average value ${optionText} must be in (0, ${totalAvg * 2}] and not repeat stem numbers`,
          }
        }
        return { ok: true }
      }
      if (variant === 'medium_join') {
        const oldAvg = Number(c.oldAvg)
        if (num === null || num <= oldAvg || num > 120) {
          return {
            ok: false,
            reason: `Rising-average newcomer age ${optionText} must exceed ${oldAvg} and be <= 120`,
          }
        }
        return { ok: true }
      }
      const recordedAvg = Number(c.recordedAvg)
      if (num === null || num <= recordedAvg || num > 100) {
        return {
          ok: false,
          reason: `Corrected quiz average ${optionText} must be in (${recordedAvg}, 100]`,
        }
      }
      return { ok: true }
    }

    case 'time-and-work': {
      if (variant === 'easy_together') {
        const fastest = Math.min(Number(c.a), Number(c.b))
        if (num === null || num <= 0 || num >= fastest) {
          return {
            ok: false,
            reason: `Working-together time ${optionText} must be strictly less than fastest worker (${fastest})`,
          }
        }
        return { ok: true }
      }
      if (variant === 'medium_alone') {
        const together = Number(c.together)
        const a = Number(c.a)
        if (num === null || num <= together || num > a * 3) {
          return {
            ok: false,
            reason: `Single worker time ${optionText} must exceed combined time (${together})`,
          }
        }
        return { ok: true }
      }
      const fill = Number(c.fill)
      if (num === null || num <= fill) {
        return {
          ok: false,
          reason: `Fill time with open drain ${optionText} must be slower than inlet alone (${fill})`,
        }
      }
      return { ok: true }
    }

    case 'speed-time-distance': {
      if (variant === 'easy_convert') {
        const speedKmh = Number(c.speedKmh)
        if (num === null || num <= 0 || num >= 80 || num >= speedKmh) {
          return {
            ok: false,
            reason: `Vehicle speed in m/s (${optionText}) must be realistic in (0, min(80, ${speedKmh}))`,
          }
        }
        return { ok: true }
      }
      if (variant === 'medium_harmonic') {
        const minS = Math.min(Number(c.s1), Number(c.s2))
        const maxS = Math.max(Number(c.s1), Number(c.s2))
        if (num === null || num < minS || num >= maxS) {
          return {
            ok: false,
            reason: `Round-trip average speed ${optionText} must lie in [${minS}, ${maxS})`,
          }
        }
        return { ok: true }
      }
      const dist = Number(c.dist)
      const minSpeed = Math.min(Number(c.s1), Number(c.s2))
      const upper = dist / minSpeed
      if (num === null || num <= 0 || num >= upper) {
        return {
          ok: false,
          reason: `Meeting time ${optionText} must be in (0, ${upper})`,
        }
      }
      return { ok: true }
    }

    case 'hcf-and-lcm': {
      if (variant === 'easy_hcf') {
        const minAB = Math.min(Number(c.a), Number(c.b))
        if (num === null || num < 1 || num > minAB) {
          return {
            ok: false,
            reason: `HCF candidate ${optionText} must lie in [1, ${minAB}]`,
          }
        }
        return { ok: true }
      }
      if (variant === 'easy_lcm') {
        const a = Number(c.a)
        const b = Number(c.b)
        const maxAB = Math.max(a, b)
        if (num === null || num < maxAB || num > a * b) {
          return {
            ok: false,
            reason: `LCM candidate ${optionText} must lie in [${maxAB}, ${a * b}]`,
          }
        }
        return { ok: true }
      }
      if (variant === 'medium_relation') {
        const lcm = Number(c.l)
        if (num === null || num < 1 || num > lcm) {
          return {
            ok: false,
            reason: `Product-identity number ${optionText} must lie in [1, ${lcm}]`,
          }
        }
        return { ok: true }
      }
      const maxTriple = Math.max(Number(c.a), Number(c.b), Number(c.c))
      if (num === null || num < maxTriple) {
        return {
          ok: false,
          reason: `Three-timer LCM ${optionText} must be >= ${maxTriple}`,
        }
      }
      return { ok: true }
    }
  }
}

export function countPassingDistractors(question: InternalGeneratedQuestion): number {
  let count = 0
  for (const d of question.distractors) {
    if (evaluateDistractorSanity(question, d.text).ok) {
      count++
    }
  }
  return count
}

const PERCENTAGE_OUTCOME_VARIANTS = new Set([
  'hard_successive',
  'hard_equal_sp',
  'medium_successive',
  'hard_markup_discount',
])

/**
 * Verifies that every emitted `calculation_slip` option passes per-topic sanity bounds
 * AND lies within a believable range of the true answer.
 */
export function isBelievableCalculationSlip(
  question: InternalGeneratedQuestion,
  optionText: string,
): SanityCheckResult {
  const sanity = evaluateDistractorSanity(question, optionText)
  if (!sanity.ok) return sanity

  const variant = String(question.crossCheck.variant ?? '')
  if (PERCENTAGE_OUTCOME_VARIANTS.has(variant)) {
    const corr = parseSignedOutcome(question.correctText)
    const cand = parseSignedOutcome(optionText)
    if (corr === null || cand === null || Math.abs(cand - corr) > 40) {
      return {
        ok: false,
        reason: `Percentage slip ${optionText} is > 40 points from ${question.correctText}`,
      }
    }
    return { ok: true }
  }

  const corrNum = extractOptionNumber(question.correctText)
  const candNum = extractOptionNumber(optionText)
  if (corrNum === null || candNum === null || corrNum <= 0 || candNum <= 0) {
    return { ok: false, reason: `Non-positive slip ${optionText}` }
  }
  if (candNum < corrNum * 0.5 || candNum > corrNum * 1.8) {
    return {
      ok: false,
      reason: `Calculation slip ${optionText} is outside believable [0.5x, 1.8x] range of ${question.correctText}`,
    }
  }
  return { ok: true }
}
