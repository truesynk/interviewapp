import { DIFFICULTY_CONFIG } from '../config.ts'
import {
  formatRupees,
  formatUnit,
  makeDigitSwapSlip,
  makeDroppedCarrySlip,
  selectThreeDistractors,
} from '../distractors.ts'
import { createPrng } from '../prng.ts'
import {
  rat,
  ratAdd,
  ratDiv,
  ratMul,
  ratPowInt,
  ratSub,
} from '../rational.ts'
import type {
  Difficulty,
  DistractorCandidate,
  InternalGeneratedQuestion,
} from '../types.ts'

interface EasySiSpec {
  r: number
  t: number
  step: number
  minK: number
  maxK: number
}

// Guarantees BOTH exact whole-rupee SI and exact whole-rupee compound interest over the SAME t years.
const EASY_SI_SPECS: readonly EasySiSpec[] = [
  { r: 10, t: 2, step: 1000, minK: 1, maxK: 9 },
  { r: 10, t: 3, step: 1000, minK: 1, maxK: 9 },
  { r: 10, t: 4, step: 10000, minK: 1, maxK: 2 },
  { r: 20, t: 2, step: 1000, minK: 1, maxK: 8 },
  { r: 20, t: 3, step: 1000, minK: 1, maxK: 8 },
  { r: 5, t: 2, step: 2000, minK: 1, maxK: 8 },
  { r: 5, t: 3, step: 8000, minK: 1, maxK: 3 },
]

interface MediumSiSpec {
  r: number
  t: number
  principals: readonly number[]
}

// Guarantees amount % 100 === 0 and multiple principals with believable digit swaps (< amount).
const MEDIUM_SI_SPECS: readonly MediumSiSpec[] = [
  { r: 10, t: 2, principals: [1500, 2500, 3500, 4500, 5500, 6500] },
  { r: 10, t: 4, principals: [1500, 2500, 3500, 4500, 5500, 6500] },
  { r: 10, t: 5, principals: [1200, 1600, 2400, 3200, 3600, 4800, 5400, 6400] },
  { r: 5, t: 4, principals: [1500, 2500, 3500, 4500, 5500, 6500] },
  { r: 12, t: 5, principals: [1500, 2500, 3500, 4500, 5500, 6500] },
]

export function generateSimpleInterestQuestion(
  seed: number,
  difficulty: Difficulty,
): InternalGeneratedQuestion {
  const prng = createPrng(seed)
  const cfg = DIFFICULTY_CONFIG[difficulty]

  if (difficulty === 'easy') {
    const spec = prng.pick(EASY_SI_SPECS)
    const p = prng.int(spec.minK, spec.maxK) * spec.step
    const r = spec.r
    const t = spec.t
    const pRat = rat(p)
    const si = ratMul(pRat, rat(r * t, 100))
    const amount = ratAdd(pRat, si)
    const trueSamePeriodCi = ratSub(
      ratMul(pRat, ratPowInt(ratAdd(rat(1), rat(r, 100)), t)),
      pRat,
    )
    const correctText = formatRupees(si)

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(trueSamePeriodCi),
        rationale: `Applied the compound interest formula for all ${t} years instead of simple interest.`,
      },
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(ratMul(pRat, rat(r, 100))),
        rationale: 'Calculated 1 year of interest and forgot to multiply by time T.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(ratMul(pRat, rat(r + t, 100))),
        rationale: 'Added R and T instead of multiplying R × T in P×R×T/100.',
      },
      {
        mistakeType: 'misread',
        text: formatRupees(amount),
        rationale: 'Reported total amount (Principal + SI) instead of interest only.',
      },
    ]

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: [
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(ratAdd(pRat, rat(r * t))),
          rationale: 'Computed R×T without scaling by principal P/100.',
        },
      ],
    })

    return {
      topicSlug: 'simple-interest',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `What is the simple interest on ${formatRupees(pRat)} invested at ${r}% per annum for ${t} years?`,
      correctText,
      distractors,
      explanation: `SI = (P × R × T) / 100 = (${p} × ${r} × ${t}) / 100 = ${correctText}.`,
      crossCheck: {
        variant: 'easy_si',
        p,
        r,
        t,
        siNum: si.num.toString(),
        siDen: si.den.toString(),
        ciTrapNum: trueSamePeriodCi.num.toString(),
        ciTrapDen: trueSamePeriodCi.den.toString(),
      },
    }
  }

  if (difficulty === 'medium') {
    const spec = prng.pick(MEDIUM_SI_SPECS)
    const p = prng.pick(spec.principals)
    const r = spec.r
    const t = spec.t
    const pRat = rat(p)
    const si = ratMul(pRat, rat(r * t, 100))
    const amount = ratAdd(pRat, si)
    const correctText = formatRupees(pRat)

    const swapSlip = makeDigitSwapSlip({
      sourceValue: pRat.num,
      correctValue: pRat.num,
      validate: (v) => v > 0n && v < amount.num,
      format: formatRupees,
      rationalePrefix: 'Transposed two non-zero digits while writing the original principal',
    })

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'trap',
        text: formatRupees(ratMul(amount, rat(100 - r * t, 100))),
        rationale: `Subtracted ${r * t}% from the final amount instead of dividing by (1 + RT/100).`,
      },
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(ratSub(amount, ratMul(amount, rat(r, 100)))),
        rationale: 'Subtracted only a single year percentage from the total amount.',
      },
      ...(swapSlip ? [swapSlip] : []),
      {
        mistakeType: 'misread',
        text: formatRupees(si),
        rationale: 'Reported the interest earned instead of the original principal.',
      },
    ]

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: [
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(ratSub(amount, rat(r * t))),
          rationale: 'Subtracted RT directly as rupees from the final amount.',
        },
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(ratSub(pRat, ratMul(pRat, rat(r, 100)))),
          rationale: 'Subtracted 1 year interest from the recovered principal.',
        },
      ],
    })

    return {
      topicSlug: 'simple-interest',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `A deposit grows to ${formatRupees(amount)} in ${t} years at ${r}% per annum simple interest. What was the original principal?`,
      correctText,
      distractors,
      explanation: `Principal = Amount ÷ (1 + ${r}×${t}/100) = ${correctText}.`,
      crossCheck: {
        variant: 'medium_principal',
        p,
        r,
        t,
        amountNum: amount.num.toString(),
        amountDen: amount.den.toString(),
      },
    }
  }

  // Hard: sum becomes k1 times in T1 years -> how many years to become k2 times?
  const k1 = prng.pick([2, 3])
  const k2 = k1 === 2 ? prng.pick([4, 5, 6, 7]) : prng.pick([5, 7, 9])
  // For k1=2, k2=4, choose T1 so (k2-1)*T1 = 3*T1 always has a believable digit-swap or dropped-carry slip.
  const t1 =
    k1 === 3
      ? prng.pick([6, 12, 18])
      : k2 === 4
        ? prng.pick([8, 12, 14, 15, 16])
        : k2 % 2 === 0
          ? prng.pick([6, 8, 9, 10, 12])
          : prng.pick([4, 6, 8, 10, 12])

  const correctYears = ratDiv(rat((k2 - 1) * t1), rat(k1 - 1))
  const correctText = formatUnit(correctYears, 'years')

  const scaledMultiple = ratDiv(rat(k2 * t1), rat(k1))
  const directMultiple = rat(k2 * t1)
  const extraAfterT1 = ratSub(correctYears, rat(t1))

  const swapSlip = makeDigitSwapSlip({
    sourceValue: correctYears.num,
    correctValue: correctYears.num,
    validate: (v) => v > BigInt(t1) && v <= BigInt(t1 * k2 * 3),
    format: (v) => formatUnit(v, 'years'),
    rationalePrefix: 'Transposed two non-zero digits while writing the final number of years',
  })

  const carrySlip =
    k1 === 2
      ? makeDroppedCarrySlip({
          factor: k2 - 1,
          operand: t1,
          correctValue: correctYears.num,
          format: (v) => formatUnit(v, 'years'),
          rationale: `Dropped a tens carry while multiplying (${k2} - 1) × ${t1}.`,
        })
      : null

  const slipCandidate = carrySlip ?? swapSlip

  // Genuine misread candidate (distinct from scaledMultiple):
  // Either extra years after T1 (when > t1) OR misread "becomes k2 times" as earning k2× interest (k2 * t1 / (k1 - 1)).
  let misreadCandidate: DistractorCandidate | null = null
  if (extraAfterT1.num > BigInt(t1) && extraAfterT1.num !== scaledMultiple.num) {
    misreadCandidate = {
      mistakeType: 'misread',
      text: formatUnit(extraAfterT1, 'years'),
      rationale: 'Reported extra years after T1 instead of total years from the start.',
    }
  } else if (k1 > 2 && (k2 * t1) % (k1 - 1) === 0) {
    const interestMultipleYears = ratDiv(rat(k2 * t1), rat(k1 - 1))
    misreadCandidate = {
      mistakeType: 'misread',
      text: formatUnit(interestMultipleYears, 'years'),
      rationale: `Misread "becomes ${k2} times" as gaining ${k2}× interest (${k2} ÷ ${k1 - 1} × ${t1} instead of (${k2} - 1) ÷ ${k1 - 1} × ${t1}).`,
    }
  }

  const candidates: DistractorCandidate[] = [
    {
      mistakeType: 'wrong_formula',
      text: formatUnit(scaledMultiple, 'years'),
      rationale: `Scaled total multiples by (${k2}/${k1}) × T1 instead of using interest multiples (k - 1).`,
    },
    {
      mistakeType: 'trap',
      text: formatUnit(directMultiple, 'years'),
      rationale: `Multiplied T1 directly by ${k2} (${k2} × T1) instead of using (${k2} - 1)/(${k1} - 1).`,
    },
    ...(misreadCandidate ? [misreadCandidate] : []),
    ...(slipCandidate ? [slipCandidate] : []),
  ]

  const distractors = selectThreeDistractors({
    prng,
    correctText,
    candidates,
    fallbackPool: [
      ...(swapSlip ? [swapSlip] : []),
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(ratDiv(rat((k2 - k1) * t1), rat(k1 - 1)), 'years'),
        rationale: `Subtracted (${k2} - ${k1}) instead of (${k2} - 1) in the growth ratio.`,
      },
    ],
  })

  return {
    topicSlug: 'simple-interest',
    difficulty,
    seconds: cfg.seconds,
    seed,
    stem: `At a fixed simple interest rate, a sum becomes ${k1} times itself in ${t1} years. In how many total years will it become ${k2} times itself?`,
    correctText,
    distractors,
    explanation: `Interest grows by ${k1 - 1}× principal in ${t1} years, so ${k2 - 1}× principal takes ${t1} × (${k2 - 1}/${k1 - 1}) = ${correctText}.`,
    crossCheck: {
      variant: 'hard_multiples',
      k1,
      k2,
      t1,
      expectedNum: correctYears.num.toString(),
      expectedDen: correctYears.den.toString(),
    },
  }
}
