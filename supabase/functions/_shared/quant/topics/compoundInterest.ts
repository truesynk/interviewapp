import { DIFFICULTY_CONFIG } from '../config.ts'
import {
  formatRupees,
  makeDigitSwapSlip,
  selectThreeDistractors,
} from '../distractors.ts'
import { createPrng } from '../prng.ts'
import { rat, ratAdd, ratMul, ratPowInt, ratSub } from '../rational.ts'
import type {
  Difficulty,
  DistractorCandidate,
  InternalGeneratedQuestion,
} from '../types.ts'

interface HalfYearlySpec {
  annualR: number
  halfR: number
  periods: number
  yearsLabel: string
  step: number
  minK: number
  maxK: number
}

const HALF_YEARLY_SPECS: readonly HalfYearlySpec[] = [
  { annualR: 10, halfR: 5, periods: 2, yearsLabel: '1 year', step: 400, minK: 3, maxK: 22 },
  { annualR: 20, halfR: 10, periods: 2, yearsLabel: '1 year', step: 500, minK: 2, maxK: 20 },
  { annualR: 20, halfR: 10, periods: 3, yearsLabel: '1.5 years', step: 1000, minK: 2, maxK: 12 },
  { annualR: 12, halfR: 6, periods: 2, yearsLabel: '1 year', step: 2500, minK: 1, maxK: 6 },
  { annualR: 16, halfR: 8, periods: 2, yearsLabel: '1 year', step: 2500, minK: 1, maxK: 6 },
  { annualR: 8, halfR: 4, periods: 2, yearsLabel: '1 year', step: 2500, minK: 1, maxK: 6 },
]

export function generateCompoundInterestQuestion(
  seed: number,
  difficulty: Difficulty,
): InternalGeneratedQuestion {
  const prng = createPrng(seed)
  const cfg = DIFFICULTY_CONFIG[difficulty]

  if (difficulty === 'easy') {
    const spec = prng.pick([
      { r: 5, step: 400, minK: 3, maxK: 20 },
      { r: 10, step: 500, minK: 2, maxK: 22 },
      { r: 20, step: 500, minK: 2, maxK: 18 },
    ])
    const r = spec.r
    const p = prng.int(spec.minK, spec.maxK) * spec.step
    const pRat = rat(p)
    const rate = rat(r, 100)
    const amount = ratMul(pRat, ratPowInt(ratAdd(rat(1), rate), 2))
    const ci = ratSub(amount, pRat)
    const si = ratMul(pRat, rat(r * 2, 100))
    const extraInterest = ratSub(ci, si)
    const correctText = formatRupees(ci)

    const swapSlip = makeDigitSwapSlip({
      sourceValue: ci.num,
      correctValue: ci.num,
      validate: (v) => v > 0n && v <= BigInt(p * 2),
      format: formatRupees,
      rationalePrefix: 'Transposed two non-zero digits while writing compound interest',
    })

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(si),
        rationale: 'Computed simple interest instead of compound interest.',
      },
      {
        mistakeType: 'misread',
        text: formatRupees(amount),
        rationale: 'Reported total compound amount instead of compound interest.',
      },
      ...(swapSlip ? [swapSlip] : []),
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(ratAdd(ci, extraInterest)),
        rationale: 'Double-counted the second-year interest-on-interest term.',
      },
      {
        mistakeType: 'trap',
        text: formatRupees(ratMul(pRat, rate)),
        rationale: 'Computed only 1 year of interest instead of 2.',
      },
    ]

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: [
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(ratAdd(ci, ratMul(pRat, rate))),
          rationale: 'Added one extra period of simple interest.',
        },
      ],
    })

    return {
      topicSlug: 'compound-interest',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `Find the compound interest on ${formatRupees(pRat)} at ${r}% per annum for 2 years, compounded annually.`,
      correctText,
      distractors,
      explanation: `Amount = ${p} × (1 + ${r}/100)² = ${formatRupees(amount)}. CI = ${formatRupees(amount)} - ${formatRupees(pRat)} = ${correctText}.`,
      crossCheck: {
        variant: 'annual',
        p,
        r,
        periods: 2,
        ciNum: ci.num.toString(),
        ciDen: ci.den.toString(),
      },
    }
  }

  if (difficulty === 'medium') {
    const spec = prng.pick(HALF_YEARLY_SPECS)
    const { annualR, halfR, periods, yearsLabel, step, minK, maxK } = spec
    const p = prng.int(minK, maxK) * step
    const pRat = rat(p)
    const halfRate = rat(halfR, 100)
    const amount = ratMul(pRat, ratPowInt(ratAdd(rat(1), halfRate), periods))
    const ci = ratSub(amount, pRat)
    const simpleAnnualRate = rat(periods === 3 ? annualR + annualR / 2 : annualR, 100)
    const simpleInterest = ratMul(pRat, simpleAnnualRate)
    const unhalvedPeriods = ratSub(
      ratMul(pRat, ratPowInt(ratAdd(rat(1), rat(annualR, 100)), periods)),
      pRat,
    )
    const onePeriodShort = ratSub(
      ratMul(pRat, ratPowInt(ratAdd(rat(1), halfRate), periods - 1)),
      pRat,
    )
    const correctText = formatRupees(ci)

    const swapSlip = makeDigitSwapSlip({
      sourceValue: ci.num,
      correctValue: ci.num,
      validate: (v) => v > 0n && v <= BigInt(p * 2),
      format: formatRupees,
      rationalePrefix: 'Transposed two non-zero digits while writing compound interest',
    })

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(simpleInterest),
        rationale: 'Used simple interest instead of half-yearly compounding.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(unhalvedPeriods),
        rationale: `Multiplied periods by ${periods} without halving the annual ${annualR}% rate.`,
      },
      {
        mistakeType: 'misread',
        text: formatRupees(amount),
        rationale: 'Reported final amount instead of compound interest earned.',
      },
      {
        mistakeType: 'trap',
        text: formatRupees(onePeriodShort),
        rationale: `Stopped after ${periods - 1} half-year ${periods - 1 === 1 ? 'period' : 'periods'} instead of ${periods}.`,
      },
      ...(swapSlip ? [swapSlip] : []),
    ]

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: [
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(ratAdd(ci, ratMul(pRat, ratMul(halfRate, halfRate)))),
          rationale: 'Double-counted the interest-on-interest compounding term.',
        },
      ],
    })

    return {
      topicSlug: 'compound-interest',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `What is the compound interest on ${formatRupees(pRat)} for ${yearsLabel} at ${annualR}% per annum, compounded half-yearly?`,
      correctText,
      distractors,
      explanation: `Half-yearly rate = ${halfR}%, periods = ${periods}. Amount = ${formatRupees(amount)}, CI = ${correctText}.`,
      crossCheck: {
        variant: 'half_yearly',
        p,
        r: halfR,
        periods,
        ciNum: ci.num.toString(),
        ciDen: ci.den.toString(),
      },
    }
  }

  // Hard: 3-year annual compounding with exact integer result.
  const hardSpec = prng.pick([
    { r: 10, step: 1000, minK: 2, maxK: 18 },
    { r: 20, step: 1000, minK: 2, maxK: 15 },
    { r: 5, step: 8000, minK: 1, maxK: 4 },
  ])
  const r = hardSpec.r
  const p = prng.int(hardSpec.minK, hardSpec.maxK) * hardSpec.step
  const pRat = rat(p)
  const rate = rat(r, 100)
  const amount = ratMul(pRat, ratPowInt(ratAdd(rat(1), rate), 3))
  const ci = ratSub(amount, pRat)
  const si = ratMul(pRat, rat(r * 3, 100))
  const twoYearCi = ratSub(ratMul(pRat, ratPowInt(ratAdd(rat(1), rate), 2)), pRat)
  const missingCubic = ratSub(ci, ratMul(pRat, ratPowInt(rate, 3)))
  const correctText = formatRupees(ci)

  const swapSlip = makeDigitSwapSlip({
    sourceValue: ci.num,
    correctValue: ci.num,
    validate: (v) => v > 0n && v <= BigInt(p * 2),
    format: formatRupees,
    rationalePrefix: 'Transposed two non-zero digits while writing compound interest',
  })

  const candidates: DistractorCandidate[] = [
    {
      mistakeType: 'wrong_formula',
      text: formatRupees(si),
      rationale: 'Used 3-year simple interest instead of compound interest.',
    },
    {
      mistakeType: 'wrong_formula',
      text: formatRupees(missingCubic),
      rationale: 'Included 2nd-order terms but omitted the final r³ compounding term.',
    },
    {
      mistakeType: 'misread',
      text: formatRupees(amount),
      rationale: 'Reported total amount after 3 years instead of interest.',
    },
    {
      mistakeType: 'trap',
      text: formatRupees(twoYearCi),
      rationale: 'Stopped at 2 years of compounding instead of 3.',
    },
    ...(swapSlip ? [swapSlip] : []),
  ]

  const distractors = selectThreeDistractors({
    prng,
    correctText,
    candidates,
    fallbackPool: [
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(ratAdd(ci, ratMul(pRat, ratPowInt(rate, 3)))),
        rationale: 'Double-counted the r³ compounding term.',
      },
    ],
  })

  return {
    topicSlug: 'compound-interest',
    difficulty,
    seconds: cfg.seconds,
    seed,
    stem: `Find the compound interest on ${formatRupees(pRat)} at ${r}% per annum for 3 years, compounded annually.`,
    correctText,
    distractors,
    explanation: `Amount = ${p} × (1 + ${r}/100)³ = ${formatRupees(amount)}. CI = ${formatRupees(amount)} - ${formatRupees(pRat)} = ${correctText}.`,
    crossCheck: {
      variant: 'annual',
      p,
      r,
      periods: 3,
      ciNum: ci.num.toString(),
      ciDen: ci.den.toString(),
    },
  }
}
