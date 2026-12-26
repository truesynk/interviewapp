import { DIFFICULTY_CONFIG } from '../config.ts'
import {
  formatPercentChange,
  formatRupees,
  makeDigitSwapSlip,
  makeDroppedCarrySlip,
  makePlaceValueSlip,
  makeWrongLastStepSlip,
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
  ratToExactDecimal,
} from '../rational.ts'
import type {
  Difficulty,
  DistractorCandidate,
  InternalGeneratedQuestion,
} from '../types.ts'

interface EasyPercentSpec {
  p: number
  step: number
  minK: number
  maxK: number
}

const EASY_PERCENT_SPECS: readonly EasyPercentSpec[] = [
  { p: 10, step: 900, minK: 1, maxK: 4 },
  { p: 20, step: 400, minK: 2, maxK: 9 },
  { p: 25, step: 1200, minK: 1, maxK: 3 },
  { p: 30, step: 700, minK: 1, maxK: 5 },
]

// Clean base values divisible by 400 whose digits yield believable reverse-percentage problems.
const MEDIUM_PERCENT_ORIGINALS: readonly number[] = [
  2400,
  2800,
  3200,
  3600,
  4000,
  4200,
  4800,
  5400,
  5600,
  6400,
  7200,
  7600,
  8400,
]

export function generatePercentagesQuestion(
  seed: number,
  difficulty: Difficulty,
): InternalGeneratedQuestion {
  const prng = createPrng(seed)
  const cfg = DIFFICULTY_CONFIG[difficulty]

  if (difficulty === 'easy') {
    const spec = prng.pick(EASY_PERCENT_SPECS)
    const p = spec.p
    const base = prng.int(spec.minK, spec.maxK) * spec.step
    const baseRat = rat(base)
    const rate = rat(p, 100)
    const delta = ratMul(baseRat, rate)
    const correct = ratAdd(baseRat, delta)
    const correctText = formatRupees(correct)

    const context = prng.pick([
      'a campus club budget',
      'a monthly utility bill',
      'an equipment fund',
      'a team software budget',
    ])

    const slipCandidate =
      makeDigitSwapSlip({
        sourceValue: delta.num,
        correctValue: correct.num,
        offset: BigInt(base),
        validate: (v) => v > BigInt(base) && v <= BigInt(base * 2),
        format: formatRupees,
        rationalePrefix: `Transposed two non-zero digits in the ${p}% increase before adding to the base`,
      }) ??
      makeDroppedCarrySlip({
        factor: p,
        operand: base / 100,
        offset: BigInt(base),
        correctValue: correct.num,
        format: formatRupees,
        rationale: `Dropped a tens carry while multiplying ${p} × ${base / 100} before adding to the base.`,
      }) ??
      makePlaceValueSlip({
        base: BigInt(base),
        term: delta.num,
        correctValue: correct.num,
        format: formatRupees,
        rationale: `Place-value shift: added 0.1× of the ${p}% increase (₹${(delta.num / 10n).toString()} instead of ₹${delta.num.toString()}) to the base.`,
      })

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(ratMul(baseRat, ratPowInt(ratAdd(rat(1), rate), 2))),
        rationale: `Compounded the ${p}% increase twice instead of applying it once.`,
      },
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(ratDiv(baseRat, rat(100 - p, 100))),
        rationale: `Divided by (1 - ${p}/100) instead of multiplying by (1 + ${p}/100).`,
      },
      ...(slipCandidate ? [slipCandidate] : []),
      {
        mistakeType: 'misread',
        text: formatRupees(delta),
        rationale: 'Reported only the increase amount rather than the new total.',
      },
    ]

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: [
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(ratAdd(baseRat, rat(p))),
          rationale: `Added the percentage number (${p}) directly as rupees.`,
        },
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(ratAdd(baseRat, ratMul(delta, rat(2)))),
          rationale: 'Applied double the stated percentage increase.',
        },
      ],
    })

    return {
      topicSlug: 'percentages',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `If ${context} of ${formatRupees(baseRat)} increases by ${p}%, what is the new total?`,
      correctText,
      distractors,
      explanation: `Increase = ${p}% of ${formatRupees(baseRat)} = ${formatRupees(delta)}. New total = ${formatRupees(baseRat)} + ${formatRupees(delta)} = ${correctText}.`,
      crossCheck: {
        variant: 'easy_inc',
        base,
        p,
        expectedNum: correct.num.toString(),
        expectedDen: correct.den.toString(),
      },
    }
  }

  if (difficulty === 'medium') {
    const p = prng.pick([10, 20, 25, 30, 40, 50])
    const original = prng.pick(MEDIUM_PERCENT_ORIGINALS)
    const origRat = rat(original)
    const hike = ratMul(origRat, rat(p, 100))
    const finalRat = ratAdd(origRat, hike)
    const correctText = formatRupees(origRat)

    const context = prng.pick([
      'a monthly stipend',
      'a monthly rent',
      'an annual membership fee',
      'a courier contract',
    ])

    const swapSlip = makeDigitSwapSlip({
      sourceValue: origRat.num,
      correctValue: origRat.num,
      validate: (v) => v > 0n && v < finalRat.num,
      format: formatRupees,
      rationalePrefix: 'Transposed two non-zero digits while writing the original value',
    })

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'trap',
        text: formatRupees(ratMul(finalRat, rat(100 - p, 100))),
        rationale: `Symmetric-percentage trap: subtracted ${p}% from the new value instead of dividing by (1 + ${p}/100).`,
      },
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(ratSub(finalRat, rat(p))),
        rationale: `Subtracted the percentage number (${p}) directly as rupees instead of reversing ${p}%.`,
      },
      ...(swapSlip ? [swapSlip] : []),
      {
        mistakeType: 'misread',
        text: formatRupees(ratAdd(finalRat, hike)),
        rationale: 'Added the increase again instead of working backwards.',
      },
    ]

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: [
        {
          mistakeType: 'misread',
          text: formatRupees(hike),
          rationale: 'Reported the hike instead of the original amount.',
        },
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(ratDiv(finalRat, rat(2))),
          rationale: 'Halved the final value instead of dividing by (1 + p/100).',
        },
      ],
    })

    return {
      topicSlug: 'percentages',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `After a ${p}% increase, ${context} becomes ${formatRupees(finalRat)}. What was it before the increase?`,
      correctText,
      distractors,
      explanation: `Original = ${formatRupees(finalRat)} ÷ (1 + ${p}/100) = ${correctText}.`,
      crossCheck: {
        variant: 'medium_reverse',
        original,
        p,
        finalNum: finalRat.num.toString(),
        finalDen: finalRat.den.toString(),
      },
    }
  }

  // Hard: successive percentage increase then decrease.
  const pairs: ReadonlyArray<[number, number]> = [
    [20, 20],
    [25, 20],
    [30, 30],
    [40, 25],
    [50, 20],
    [40, 30],
    [20, 15],
    [30, 20],
    [50, 40],
    [10, 10],
  ]
  const [p1, p2] = prng.pick(pairs)
  const linearDiff = rat(p1 - p2)
  const cross = rat(p1 * p2, 100)
  const netChange = ratSub(linearDiff, cross)
  const correctText = formatPercentChange(netChange)

  const signSlipVal = ratAdd(linearDiff, cross)
  const signSlip = makeWrongLastStepSlip({
    text: formatPercentChange(signSlipVal),
    rationale: 'Wrong last step: added +p1×p2/100 instead of subtracting -p1×p2/100.',
    candidateValue: signSlipVal,
    correctValue: netChange,
    isPercentageOutcome: true,
  })

  const candidates: DistractorCandidate[] = [
    {
      mistakeType: 'trap',
      text: formatPercentChange(linearDiff),
      rationale: 'Added +p1 and -p2 directly while ignoring the -p1×p2/100 cross term.',
    },
    ...(signSlip ? [signSlip] : []),
    {
      mistakeType: 'misread',
      text: formatPercentChange(ratSub(rat(p2 - p1), cross)),
      rationale: 'Swapped the increase and decrease percentages.',
    },
    {
      mistakeType: 'wrong_formula',
      text: formatPercentChange(rat(-cross.num, cross.den)),
      rationale: `Computed only the interaction term (-p1×p2/100 = -${ratToExactDecimal(cross)}%) and omitted (${p1} - ${p2}).`,
    },
  ]

  const distractors = selectThreeDistractors({
    prng,
    correctText,
    candidates,
    fallbackPool: [
      {
        mistakeType: 'trap',
        text: 'No change (0%)',
        rationale: 'Assumed equal up-and-down moves cancel out completely.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatPercentChange(ratSub(linearDiff, ratMul(cross, rat(2)))),
        rationale: 'Subtracted the p1×p2/100 cross term twice.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatPercentChange(rat(-cross.num * 2n, cross.den)),
        rationale: 'Doubled the interaction term and omitted (p1 - p2).',
      },
    ],
  })

  const metric = prng.pick([
    'monthly active readers',
    'weekly store footfall',
    'quarterly shipment volume',
    'daily website visits',
  ])

  return {
    topicSlug: 'percentages',
    difficulty,
    seconds: cfg.seconds,
    seed,
    stem: `A company's ${metric} rises by ${p1}% in the first month and falls by ${p2}% in the second month. What is the net percentage change across both months?`,
    correctText,
    distractors,
    explanation: `Net change = ${p1} - ${p2} - (${p1} × ${p2})/100 = ${correctText}.`,
    crossCheck: {
      variant: 'hard_successive',
      p1,
      p2,
      expectedNum: netChange.num.toString(),
      expectedDen: netChange.den.toString(),
    },
  }
}
