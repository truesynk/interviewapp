import {
  formatIndianInteger,
  gcdBigInt,
  rat,
  ratAdd,
  ratSub,
  ratToExactDecimal,
  type Rational,
} from './rational.ts'
import type { SeededPrng } from './prng.ts'
import type {
  DistractorCandidate,
  SlipKind,
} from './types.ts'

export function countDecimalPlaces(text: string): number {
  const cleaned = text.replace(/,/g, '')
  const matches = cleaned.match(/\d+\.(\d+)/g)
  if (!matches || matches.length === 0) return 0
  let maxDp = 0
  for (const m of matches) {
    const dot = m.indexOf('.')
    if (dot !== -1) {
      const len = m.length - dot - 1
      if (len > maxDp) maxDp = len
    }
  }
  return maxDp
}

/**
 * Checks whether a scalar slip value sits within a believable ratio [0.5, 1.8]
 * of the correct positive integer value.
 */
export function isWithinScalarSlipRange(candidate: bigint, correct: bigint): boolean {
  if (correct <= 0n || candidate <= 0n || candidate === correct) return false
  // 0.5 * correct <= candidate <= 1.8 * correct  <==>  2*cand >= correct && 5*cand <= 9*correct
  return candidate * 2n >= correct && candidate * 5n <= correct * 9n
}

/**
 * Finds a believable adjacent NON-ZERO digit swap of a positive integer
 * (e.g. 6,400 -> 4,600, 1,680 -> 1,860), preserving trailing zeros cleanly.
 */
export function findBelievableDigitSwap(
  value: bigint,
  correctRef: bigint = value,
): { swapped: bigint; fromStr: string; toStr: string } | null {
  if (value < 12n || correctRef <= 0n) return null
  const str = value.toString()
  for (let i = str.length - 2; i >= 0; i--) {
    const a = str[i]
    const b = str[i + 1]
    if (a === '0' || b === '0' || a === b) continue
    const swappedStr = `${str.slice(0, i)}${b}${a}${str.slice(i + 2)}`
    const swapped = BigInt(swappedStr)
    if (isWithinScalarSlipRange(swapped, correctRef)) {
      return { swapped, fromStr: str, toStr: swappedStr }
    }
  }
  return null
}

function buildCalculationSlipCandidate(
  slipKind: SlipKind,
  text: string,
  rationale: string,
): DistractorCandidate {
  return {
    mistakeType: 'calculation_slip',
    slipKind,
    text,
    rationale,
  }
}

/**
 * Emits a `calculation_slip` for transposing two adjacent non-zero digits
 * in an intermediate or final value, only when within [0.5, 1.8] of correct.
 */
export function makeDigitSwapSlip(params: {
  sourceValue: bigint
  correctValue: bigint
  offset?: bigint
  sign?: 1n | -1n
  validate?: (result: bigint) => boolean
  format: (value: Rational) => string
  rationalePrefix: string
}): DistractorCandidate | null {
  const {
    sourceValue,
    correctValue,
    offset = 0n,
    sign = 1n,
    validate,
    format,
    rationalePrefix,
  } = params
  if (sourceValue < 12n) return null
  const str = sourceValue.toString()
  for (let i = str.length - 2; i >= 0; i--) {
    const a = str[i]
    const b = str[i + 1]
    if (a === '0' || b === '0' || a === b) continue
    const swappedSource = BigInt(`${str.slice(0, i)}${b}${a}${str.slice(i + 2)}`)
    const resultValue = offset + sign * swappedSource
    if (!isWithinScalarSlipRange(resultValue, correctValue)) continue
    if (validate && !validate(resultValue)) continue
    const swappedStr = swappedSource.toString()
    return buildCalculationSlipCandidate(
      'digit_swap',
      format(rat(resultValue)),
      offset === 0n
        ? `${rationalePrefix}: swapped digits ${a} and ${b} in ${str} → ${swappedStr}.`
        : `${rationalePrefix}: swapped digits ${a} and ${b} in ${str} → ${swappedStr} (${offset.toString()} ${sign === 1n ? '+' : '-'} ${swappedStr} = ${resultValue.toString()}).`,
    )
  }
  return null
}

const CARRY_COLUMN_BY_SCALE = new Map<number, string>([
  [1, 'tens'],
  [10, 'hundreds'],
  [100, 'thousands'],
])

/**
 * Emits a `calculation_slip` when single-digit multiplication `factor * operand * scale`
 * (2 <= factor <= 9) produces a genuine carry (>= 10) that is dropped before scaling/adding.
 */
export function makeDroppedCarrySlip(params: {
  factor: number
  operand: number
  scale?: number
  offset?: bigint
  correctValue: bigint
  format: (value: Rational) => string
  rationalePrefix?: string
}): DistractorCandidate | null {
  const {
    factor,
    operand,
    scale = 1,
    offset = 0n,
    correctValue,
    format,
    rationalePrefix,
  } = params
  const colName = CARRY_COLUMN_BY_SCALE.get(scale)
  if (!colName || !Number.isInteger(factor) || factor < 2 || factor > 9 || operand < 10) {
    return null
  }
  const ones = operand % 10
  const prodOnes = factor * ones
  if (prodOnes < 10) return null
  const carryDigit = Math.floor(prodOnes / 10)
  const keptOnes = prodOnes % 10
  const tensUp = Math.floor(operand / 10)
  const scaledOperand = operand * scale
  const droppedScaled = (factor * tensUp * 10 + keptOnes) * scale
  const resultValue = offset + BigInt(droppedScaled)
  if (!isWithinScalarSlipRange(resultValue, correctValue)) return null
  const prefix = rationalePrefix ? `${rationalePrefix}: ` : ''
  const rationale =
    offset === 0n
      ? `${prefix}Dropped carry ${carryDigit} in the ${colName} column of ${factor} × ${scaledOperand} (${factor} × ${ones} = ${prodOnes} → ${keptOnes}), giving ${droppedScaled}.`
      : `${prefix}Dropped carry ${carryDigit} in the ${colName} column of ${factor} × ${scaledOperand} (${factor} × ${ones} = ${prodOnes} → ${keptOnes}), giving ${droppedScaled} (${offset.toString()} + ${droppedScaled} = ${resultValue.toString()}).`
  return buildCalculationSlipCandidate('dropped_carry', format(rat(resultValue)), rationale)
}

/**
 * Emits a `calculation_slip` for forgetting a tens-column borrow when subtracting `minuend - subtrahend`.
 */
export function makeSubtractionBorrowSlip(params: {
  minuend: bigint
  subtrahend: bigint
  correctValue: bigint
  format: (value: Rational) => string
}): DistractorCandidate | null {
  const { minuend, subtrahend, correctValue, format } = params
  if (minuend <= subtrahend) return null
  const onesMin = minuend % 10n
  const onesSub = subtrahend % 10n
  const tensMin = (minuend / 10n) % 10n
  if (onesMin >= onesSub || tensMin < 1n) return null
  const diff = minuend - subtrahend
  const slipped = diff + 10n
  if (!isWithinScalarSlipRange(slipped, correctValue)) return null
  return buildCalculationSlipCandidate(
    'wrong_last_step',
    format(rat(slipped)),
    `Wrong last step (missed borrow): in ${minuend.toString()} - ${subtrahend.toString()}, kept unborrowed tens (+10) giving ${slipped.toString()}.`,
  )
}

/**
 * Emits a `calculation_slip` for a 0.1x place-value shift of an added/subtracted term (e.g. delta / 10),
 * keeping the resulting total strictly inside the believable [0.5, 1.8] scalar range.
 */
export function makePlaceValueSlip(params: {
  base: bigint
  term: bigint
  sign?: 1n | -1n
  correctValue: bigint
  validate?: (result: bigint) => boolean
  format: (value: Rational) => string
  termLabel: string
}): DistractorCandidate | null {
  const {
    base,
    term,
    sign = 1n,
    correctValue,
    validate,
    format,
    termLabel,
  } = params
  if (term < 10n || term % 10n !== 0n) return null
  const shiftedTerm = term / 10n
  const resultValue = base + sign * shiftedTerm
  if (!isWithinScalarSlipRange(resultValue, correctValue)) return null
  if (validate && !validate(resultValue)) return null
  const rationale = `Place-value shift (factor 0.1× on ${termLabel}): used ${shiftedTerm.toString()} instead of ${term.toString()} (${base.toString()} ${sign === 1n ? '+' : '-'} ${shiftedTerm.toString()} = ${resultValue.toString()}).`
  return buildCalculationSlipCandidate('place_value', format(rat(resultValue)), rationale)
}

/**
 * Emits a `calculation_slip` for adding instead of subtracting the `+(mulA×mulB/100)` cross term
 * in a two-step percentage formula (`firstTerm ± secondTerm - mulA×mulB/100`).
 */
export function makeWrongLastStepSlip(params: {
  firstTerm: number
  linearOp: '+' | '-'
  secondTerm: number
  mulA: number
  mulB: number
  text: string
  candidateValue: Rational
  correctValue: Rational
  isPercentageOutcome?: boolean
}): DistractorCandidate | null {
  const {
    firstTerm,
    linearOp,
    secondTerm,
    mulA,
    mulB,
    text,
    candidateValue,
    correctValue,
    isPercentageOutcome = false,
  } = params
  const linear =
    linearOp === '+' ? rat(firstTerm + secondTerm) : ratSub(rat(firstTerm), rat(secondTerm))
  const expectedCandidate = ratAdd(linear, rat(mulA * mulB, 100))
  if (
    expectedCandidate.num * candidateValue.den !==
    candidateValue.num * expectedCandidate.den
  ) {
    throw new Error(
      `makeWrongLastStepSlip mismatch: ${firstTerm} ${linearOp} ${secondTerm} + (${mulA}×${mulB}/100) != ${candidateValue.num}/${candidateValue.den}`,
    )
  }
  if (candidateValue.num === correctValue.num && candidateValue.den === correctValue.den) {
    return null
  }
  if (isPercentageOutcome) {
    // Net % outcome: keep candidate strictly within (-100%, 100%) and <= 40 percentage points away.
    const diffNum =
      candidateValue.num * correctValue.den - correctValue.num * candidateValue.den
    const diffDen = candidateValue.den * correctValue.den
    const absCand = candidateValue.num < 0n ? -candidateValue.num : candidateValue.num
    const absDiff = diffNum < 0n ? -diffNum : diffNum
    if (absCand >= 100n * candidateValue.den || absDiff > 40n * diffDen) {
      return null
    }
  } else if (
    candidateValue.den !== 1n ||
    correctValue.den !== 1n ||
    !isWithinScalarSlipRange(candidateValue.num, correctValue.num)
  ) {
    return null
  }
  const rationale = `Wrong last step: added +(${mulA}×${mulB}/100) in ${firstTerm} ${linearOp} ${secondTerm} + (${mulA}×${mulB}/100) = ${text} instead of subtracting.`
  return buildCalculationSlipCandidate('wrong_last_step', text, rationale)
}

export function formatRupees(value: Rational): string {
  const negative = value.num < 0n
  const dec = ratToExactDecimal(
    negative ? { num: -value.num, den: value.den } : value,
    2,
  )
  const [intPart, fracPart] = dec.split('.')
  const grouped = formatIndianInteger(BigInt(intPart))
  if (!fracPart) return `${negative ? '-' : ''}₹${grouped}`
  const padded = fracPart.length === 1 ? `${fracPart}0` : fracPart
  return `${negative ? '-' : ''}₹${grouped}.${padded}`
}

export function formatPercent(value: Rational, signed = false): string {
  const dec = ratToExactDecimal(value, 2)
  const prefix = signed && value.num > 0n ? '+' : ''
  return `${prefix}${dec}%`
}

export function formatPercentChange(value: Rational): string {
  if (value.num === 0n) return 'No change (0%)'
  const absDec = ratToExactDecimal(
    value.num < 0n ? { num: -value.num, den: value.den } : value,
    2,
  )
  return value.num > 0n ? `${absDec}% increase` : `${absDec}% decrease`
}

export function formatUnit(
  value: Rational,
  unit: 'days' | 'hr' | 'km/h' | 'm/s' | 'km' | 'm' | 's' | 'min' | 'years' | 'plain',
): string {
  const dec = ratToExactDecimal(value, 2)
  if (unit === 'plain') {
    if (!dec.includes('.')) return formatIndianInteger(BigInt(dec))
    return dec
  }
  if (unit === 'days') {
    return dec === '1' ? '1 day' : `${dec} days`
  }
  if (unit === 'years') {
    return dec === '1' ? '1 year' : `${dec} years`
  }
  return `${dec} ${unit}`
}

export function formatRatio(a: bigint, b: bigint): string {
  const g = gcdBigInt(a, b)
  return `${(a / g).toString()}:${(b / g).toString()}`
}

/**
 * Deterministically selects 3 distinct wrong options, enforcing:
 * - Distinct normalized text values (never equal to correctText or each other)
 * - Identical decimal places across all 4 options
 * Allows reusing a truthful mistakeType when multiple distractors share that category.
 */
export function selectThreeDistractors(params: {
  prng: SeededPrng
  correctText: string
  candidates: readonly DistractorCandidate[]
  fallbackPool?: readonly DistractorCandidate[]
}): DistractorCandidate[] {
  const { prng, correctText, candidates, fallbackPool = [] } = params
  const expectedDp = countDecimalPlaces(correctText)
  const rotated = prng.shuffle(candidates)
  const usedTexts = new Set<string>([correctText.trim().toLowerCase()])
  const picked: DistractorCandidate[] = []

  const tryPick = (pool: readonly DistractorCandidate[]): boolean => {
    for (const candidate of pool) {
      const key = candidate.text.trim().toLowerCase()
      if (!key || usedTexts.has(key)) continue
      if (countDecimalPlaces(candidate.text) !== expectedDp) continue
      usedTexts.add(key)
      picked.push(candidate)
      if (picked.length === 3) return true
    }
    return false
  }

  if (tryPick(rotated)) return picked
  if (tryPick(fallbackPool)) return picked

  throw new Error(
    `Could not select 3 distinct distractors with matching ${expectedDp} decimal places (correct="${correctText}", picked=${picked.length})`,
  )
}
