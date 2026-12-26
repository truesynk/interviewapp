import { DIFFICULTY_CONFIG } from '../config.ts'
import {
  formatPercent,
  formatRupees,
  makeDigitSwapSlip,
  makePlaceValueSlip,
  makeWrongLastStepSlip,
  selectThreeDistractors,
} from '../distractors.ts'
import { createPrng } from '../prng.ts'
import { rat, ratAbs, ratAdd, ratDiv, ratMul, ratSub } from '../rational.ts'
import type {
  Difficulty,
  DistractorCandidate,
  InternalGeneratedQuestion,
} from '../types.ts'

interface EasyDiscountSpec {
  d: number
  step: number
  minK: number
  maxK: number
}

const EASY_DISCOUNT_SPECS: readonly EasyDiscountSpec[] = [
  { d: 10, step: 1100, minK: 1, maxK: 4 },
  { d: 20, step: 600, minK: 2, maxK: 7 },
  { d: 25, step: 2000, minK: 1, maxK: 2 },
  { d: 30, step: 1300, minK: 1, maxK: 3 },
]

export function generateDiscountQuestion(
  seed: number,
  difficulty: Difficulty,
): InternalGeneratedQuestion {
  const prng = createPrng(seed)
  const cfg = DIFFICULTY_CONFIG[difficulty]

  if (difficulty === 'easy') {
    const spec = prng.pick(EASY_DISCOUNT_SPECS)
    const d = spec.d
    const mp = prng.int(spec.minK, spec.maxK) * spec.step
    const mpRat = rat(mp)
    const discountAmt = ratMul(mpRat, rat(d, 100))
    const sp = ratSub(mpRat, discountAmt)
    const correctText = formatRupees(sp)

    const item = prng.pick(['a jacket', 'a coffee maker', 'a suitcase', 'a study chair'])

    const slipCandidate =
      makeDigitSwapSlip({
        sourceValue: discountAmt.num,
        offset: BigInt(mp),
        sign: -1n,
        correctValue: sp.num,
        validate: (v) => v > 0n && v < BigInt(mp),
        format: formatRupees,
        rationalePrefix: 'Transposed two non-zero digits in the discount before subtracting from MP',
      }) ??
      makePlaceValueSlip({
        base: BigInt(mp),
        term: discountAmt.num,
        sign: -1n,
        correctValue: sp.num,
        validate: (v) => v > 0n && v < BigInt(mp),
        format: formatRupees,
        rationale: `Place-value shift: subtracted 0.1× of the discount (₹${(discountAmt.num / 10n).toString()} instead of ₹${discountAmt.num.toString()}) from MP.`,
      })

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(ratDiv(mpRat, rat(100 + d, 100))),
        rationale: `Divided marked price by (1 + ${d}/100) instead of multiplying by (1 - ${d}/100).`,
      },
      ...(slipCandidate ? [slipCandidate] : []),
      {
        mistakeType: 'misread',
        text: formatRupees(discountAmt),
        rationale: 'Reported the discount amount instead of the selling price.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(ratAdd(mpRat, discountAmt)),
        rationale: 'Added the discount instead of subtracting it.',
      },
    ]

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: [
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(ratSub(sp, discountAmt)),
          rationale: 'Applied the same discount twice.',
        },
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(ratSub(mpRat, rat(d))),
          rationale: `Subtracted the discount percentage number (${d}) directly as rupees.`,
        },
      ],
    })

    return {
      topicSlug: 'discount',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `A store lists ${item} at a marked price of ${formatRupees(mpRat)} and offers a ${d}% discount. What is the selling price?`,
      correctText,
      distractors,
      explanation: `Discount = ${d}% of ${formatRupees(mpRat)} = ${formatRupees(discountAmt)}. Selling price = ${formatRupees(mpRat)} - ${formatRupees(discountAmt)} = ${correctText}.`,
      crossCheck: { variant: 'easy_sp', mp, d, spNum: sp.num.toString(), spDen: sp.den.toString() },
    }
  }

  if (difficulty === 'medium') {
    const pairs: ReadonlyArray<[number, number]> = [
      [10, 20],
      [20, 10],
      [10, 30],
      [30, 10],
      [10, 40],
      [40, 10],
      [20, 30],
      [30, 20],
      [20, 40],
      [40, 20],
      [30, 40],
      [40, 30],
      [10, 50],
      [50, 10],
      [20, 50],
      [50, 20],
      [30, 50],
      [50, 30],
      [10, 60],
      [60, 10],
      [20, 60],
      [60, 20],
      [20, 20],
      [30, 30],
      [10, 10],
    ]
    const [d1, d2] = prng.pick(pairs)
    const storeContext = prng.pick([
      'An online store',
      'A seasonal clearance sale',
      'An apparel retailer',
      'An electronics outlet',
    ])
    const sumD = rat(d1 + d2)
    const prodD = rat(d1 * d2, 100)
    const equiv = ratSub(sumD, prodD)
    const correctText = formatPercent(equiv)

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'trap',
        text: formatPercent(sumD),
        rationale: 'Added both successive discounts directly (d1 + d2).',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatPercent(ratDiv(sumD, rat(2))),
        rationale: 'Averaged the two discounts instead of compounding them.',
      },
      ...(d1 !== d2
        ? [
            {
              mistakeType: 'wrong_formula' as const,
              text: formatPercent(rat(Math.max(d1, d2))),
              rationale: 'Took only the larger discount percentage instead of compounding both.',
            },
          ]
        : [
            {
              mistakeType: 'wrong_formula' as const,
              text: formatPercent(ratSub(sumD, ratMul(prodD, rat(2)))),
              rationale: 'Subtracted the d1×d2/100 cross term twice (d1 + d2 - 2×d1×d2/100).',
            },
          ]),
      {
        mistakeType: 'misread',
        text: formatPercent(ratSub(rat(100), equiv)),
        rationale: 'Reported the remaining payable percentage instead of the discount.',
      },
    ]

    const signFlipSlip = makeWrongLastStepSlip({
      text: formatPercent(ratAdd(sumD, prodD)),
      rationale: 'Wrong last step: added +d1×d2/100 instead of subtracting -d1×d2/100.',
      candidateValue: ratAdd(sumD, prodD),
      correctValue: equiv,
      isPercentageOutcome: true,
    })

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: signFlipSlip ? [signFlipSlip] : [],
    })

    return {
      topicSlug: 'discount',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `${storeContext} offers successive discounts of ${d1}% and ${d2}% on an item's marked price. What single discount percentage gives the same final price?`,
      correctText,
      distractors,
      explanation: `Equivalent discount = ${d1} + ${d2} - (${d1} × ${d2})/100 = ${correctText}.`,
      crossCheck: {
        variant: 'medium_successive',
        d1,
        d2,
        equivNum: equiv.num.toString(),
        equivDen: equiv.den.toString(),
      },
    }
  }

  // Hard: markup m% above CP, then discount d% on MP -> net profit/loss %.
  const pairs: ReadonlyArray<[number, number]> = [
    [20, 10],
    [20, 15],
    [20, 20],
    [20, 25],
    [25, 20],
    [30, 10],
    [30, 20],
    [35, 20],
    [40, 10],
    [40, 15],
    [40, 20],
    [40, 25],
    [40, 30],
    [40, 35],
    [45, 20],
    [50, 20],
    [50, 30],
    [50, 40],
    [60, 15],
    [60, 20],
    [60, 25],
    [60, 30],
    [60, 35],
    [60, 40],
    [70, 20],
    [70, 30],
    [75, 20],
    [80, 25],
    [80, 35],
  ]
  const [m, d] = prng.pick(pairs)
  const linear = rat(m - d)
  const cross = rat(m * d, 100)
  const net = ratSub(linear, cross)

  function formatPnL(value: typeof net): string {
    if (value.num === 0n) return 'No profit, no loss (0%)'
    return value.num > 0n
      ? `${formatPercent(value)} profit`
      : `${formatPercent(rat(-value.num, value.den))} loss`
  }

  const correctText = formatPnL(net)
  const markupOnlyDiscounted = ratSub(rat(m), cross)
  const linearPlusCross = ratAdd(linear, cross)

  const wrongFormulaCandidate: DistractorCandidate =
    markupOnlyDiscounted.num !== linearPlusCross.num && markupOnlyDiscounted.num !== net.num
      ? {
          mistakeType: 'wrong_formula',
          text: formatPnL(markupOnlyDiscounted),
          rationale: `Applied the ${d}% discount only to the ${m}% markup (m - m×d/100) instead of to the full marked price (100 + m).`,
        }
      : {
          mistakeType: 'wrong_formula',
          text: formatPnL(cross),
          rationale: `Computed only the interaction term m×d/100 (${m}×${d}/100) instead of m - d - m×d/100.`,
        }

  const signSlip = makeWrongLastStepSlip({
    text: formatPnL(linearPlusCross),
    rationale: `Wrong last step: added +m×d/100 (${m} - ${d} + ${m}×${d}/100) instead of subtracting.`,
    candidateValue: linearPlusCross,
    correctValue: net,
    isPercentageOutcome: true,
  })

  const candidates: DistractorCandidate[] = [
    {
      mistakeType: 'trap',
      text: formatPnL(linear),
      rationale: `Subtracted the discount percentage directly from the markup (${m} - ${d}), ignoring that discount applies to the marked price.`,
    },
    ...(signSlip ? [signSlip] : []),
    wrongFormulaCandidate,
    net.num !== 0n
      ? {
          mistakeType: 'misread',
          text: formatPnL(rat(-net.num, net.den)),
          rationale: `Sign confusion: found ${formatPercent(ratAbs(net))} accurately but flipped ${net.num > 0n ? 'profit to loss' : 'loss to profit'}.`,
        }
      : {
          mistakeType: 'misread',
          text: formatPnL(rat(-cross.num, cross.den)),
          rationale: `Reported only the -m×d/100 term (${formatPercent(cross)} loss) after markup and discount offset linearly.`,
        },
  ]

  const distractors = selectThreeDistractors({
    prng,
    correctText,
    candidates,
    fallbackPool: [
      {
        mistakeType: 'misread',
        text: formatPnL(rat(m)),
        rationale: 'Reported the markup percentage instead of net profit/loss.',
      },
      {
        mistakeType: 'misread',
        text: formatPnL(rat(-d)),
        rationale: 'Reported the discount percentage instead of net profit/loss.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatPnL(ratSub(linear, ratMul(cross, rat(2)))),
        rationale: 'Subtracted the m×d/100 interaction term twice.',
      },
    ],
  })

  return {
    topicSlug: 'discount',
    difficulty,
    seconds: cfg.seconds,
    seed,
    stem: `A retailer marks a product ${m}% above its cost price and then gives a ${d}% discount on the marked price. What is the retailer's net profit or loss percentage?`,
    correctText,
    distractors,
    explanation: `Net % = ${m} - ${d} - (${m} × ${d})/100 = ${correctText}.`,
    crossCheck: {
      variant: 'hard_markup_discount',
      m,
      d,
      netNum: net.num.toString(),
      netDen: net.den.toString(),
    },
  }
}
