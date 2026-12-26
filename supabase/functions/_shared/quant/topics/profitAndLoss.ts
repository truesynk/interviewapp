import { DIFFICULTY_CONFIG } from '../config.ts'
import {
  formatPercent,
  formatRupees,
  makeDigitSwapSlip,
  makeDroppedCarrySlip,
  makePlaceValueSlip,
  selectThreeDistractors,
} from '../distractors.ts'
import { createPrng } from '../prng.ts'
import { rat, ratAdd, ratDiv, ratMul, ratPowInt, ratSub } from '../rational.ts'
import type {
  Difficulty,
  DistractorCandidate,
  InternalGeneratedQuestion,
} from '../types.ts'

interface EasyProfitSpec {
  p: number
  step: number
  minK: number
  maxK: number
}

const EASY_PROFIT_SPECS: readonly EasyProfitSpec[] = [
  { p: 10, step: 900, minK: 1, maxK: 4 },
  { p: 20, step: 400, minK: 2, maxK: 9 },
  { p: 25, step: 1200, minK: 1, maxK: 3 },
  { p: 30, step: 700, minK: 1, maxK: 5 },
]

const MEDIUM_PROFIT_CPS: readonly number[] = [
  1200,
  1600,
  2400,
  2800,
  3200,
  3600,
  4000,
  4400,
  4800,
  5400,
  5600,
  6400,
]

export function generateProfitAndLossQuestion(
  seed: number,
  difficulty: Difficulty,
): InternalGeneratedQuestion {
  const prng = createPrng(seed)
  const cfg = DIFFICULTY_CONFIG[difficulty]

  if (difficulty === 'easy') {
    const spec = prng.pick(EASY_PROFIT_SPECS)
    const p = spec.p
    const cp = prng.int(spec.minK, spec.maxK) * spec.step
    const cpRat = rat(cp)
    const rate = rat(p, 100)
    const profit = ratMul(cpRat, rate)
    const sp = ratAdd(cpRat, profit)
    const correctText = formatRupees(sp)

    const item = prng.pick(['a desk lamp', 'a study table', 'a headset', 'a backpack'])

    const slipCandidate =
      makeDigitSwapSlip({
        sourceValue: profit.num,
        correctValue: sp.num,
        offset: BigInt(cp),
        validate: (v) => v > BigInt(cp) && v <= BigInt(cp * 2),
        format: formatRupees,
        rationalePrefix: 'Transposed two non-zero digits in the profit amount before adding to CP',
      }) ??
      makeDroppedCarrySlip({
        factor: p,
        operand: cp / 100,
        offset: BigInt(cp),
        correctValue: sp.num,
        format: formatRupees,
        rationale: `Dropped a tens carry while computing ${p} × ${cp / 100} before adding to CP.`,
      }) ??
      makePlaceValueSlip({
        base: BigInt(cp),
        term: profit.num,
        correctValue: sp.num,
        format: formatRupees,
        rationale: `Place-value shift: added 0.1× of the profit (₹${(profit.num / 10n).toString()} instead of ₹${profit.num.toString()}) to CP.`,
      })

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(ratMul(cpRat, ratPowInt(ratAdd(rat(1), rate), 2))),
        rationale: `Compounded the ${p}% profit margin twice instead of applying it once.`,
      },
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(ratDiv(cpRat, rat(100 - p, 100))),
        rationale: `Computed profit as ${p}% of selling price (CP ÷ (1 - ${p}/100)) instead of ${p}% of cost price.`,
      },
      ...(slipCandidate ? [slipCandidate] : []),
      {
        mistakeType: 'misread',
        text: formatRupees(profit),
        rationale: 'Reported the profit amount instead of the selling price.',
      },
    ]

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: [
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(ratAdd(cpRat, rat(p))),
          rationale: `Added the profit percentage number (${p}) directly as rupees.`,
        },
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(ratAdd(cpRat, ratMul(profit, rat(2)))),
          rationale: 'Doubled the profit margin before adding to cost price.',
        },
      ],
    })

    return {
      topicSlug: 'profit-and-loss',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `A shopkeeper buys ${item} for ${formatRupees(cpRat)} and sells it at a ${p}% profit. What is the selling price?`,
      correctText,
      distractors,
      explanation: `Profit = ${p}% of ${formatRupees(cpRat)} = ${formatRupees(profit)}. Selling price = ${formatRupees(cpRat)} + ${formatRupees(profit)} = ${correctText}.`,
      crossCheck: {
        variant: 'easy_sp',
        cp,
        p,
        spNum: sp.num.toString(),
        spDen: sp.den.toString(),
      },
    }
  }

  if (difficulty === 'medium') {
    const p = prng.pick([10, 20, 25, 40])
    const cp = prng.pick(MEDIUM_PROFIT_CPS)
    const cpRat = rat(cp)
    const profit = ratMul(cpRat, rat(p, 100))
    const sp = ratAdd(cpRat, profit)
    const correctText = formatRupees(cpRat)

    const item = prng.pick(['a keyboard', 'a bicycle', 'a printer', 'a monitor'])

    const swapSlip = makeDigitSwapSlip({
      sourceValue: cpRat.num,
      correctValue: cpRat.num,
      validate: (v) => v > 0n && v < sp.num,
      format: formatRupees,
      rationalePrefix: 'Transposed two non-zero digits while writing the cost price',
    })

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'trap',
        text: formatRupees(ratMul(sp, rat(100 - p, 100))),
        rationale: `Computed ${p}% directly on selling price instead of dividing by (1 + ${p}/100).`,
      },
      ...(swapSlip ? [swapSlip] : []),
      {
        mistakeType: 'misread',
        text: formatRupees(profit),
        rationale: 'Reported the profit earned instead of the cost price.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(ratAdd(sp, profit)),
        rationale: 'Added profit onto selling price instead of solving backwards for cost price.',
      },
    ]

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: [
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(ratSub(sp, rat(p))),
          rationale: `Subtracted the percentage number (${p}) directly as rupees.`,
        },
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(ratSub(cpRat, profit)),
          rationale: 'Subtracted profit from cost price instead of stopping at cost price.',
        },
      ],
    })

    return {
      topicSlug: 'profit-and-loss',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `Selling ${item} for ${formatRupees(sp)} earns a ${p}% profit on cost price. What was the cost price?`,
      correctText,
      distractors,
      explanation: `Cost price = ${formatRupees(sp)} ÷ (1 + ${p}/100) = ${correctText}.`,
      crossCheck: {
        variant: 'medium_cp',
        cp,
        p,
        spNum: sp.num.toString(),
        spDen: sp.den.toString(),
      },
    }
  }

  // Hard: two items sold at equal SP, one at p% gain and one at p% loss.
  const p = prng.pick([10, 20, 30, 40])
  const unitFactor = ((100 + p) * (100 - p)) / 100
  const mult = prng.int(2, 10)
  const spVal = unitFactor * mult * 10
  const sp = rat(spVal)
  const cp1 = ratDiv(sp, rat(100 + p, 100))
  const cp2 = ratDiv(sp, rat(100 - p, 100))
  const totalCp = ratAdd(cp1, cp2)
  const totalSp = ratMul(sp, rat(2))
  const lossPct = rat(p * p, 100)
  const correctText = `${formatPercent(lossPct)} loss`
  const itemsLabel = prng.pick(['two devices', 'two smartphones', 'two printers', 'two jackets'])

  const candidates: DistractorCandidate[] = [
    {
      mistakeType: 'trap',
      text: 'No profit, no loss (0%)',
      rationale: 'Assumed equal gain and loss percentages cancel out at equal selling prices.',
    },
    {
      mistakeType: 'misread',
      text: `${formatPercent(lossPct)} profit`,
      rationale: 'Computed the right p²/100 magnitude but reversed loss into profit.',
    },
    {
      mistakeType: 'wrong_formula',
      text: `${formatPercent(ratMul(lossPct, rat(2)))} loss`,
      rationale: 'Summed the p²/100 loss percentage across both items instead of taking overall net loss %.',
    },
    {
      mistakeType: 'wrong_formula',
      text: `${formatPercent(rat(p))} loss`,
      rationale: 'Used the individual rate p% instead of computing p²/100.',
    },
  ]

  const distractors = selectThreeDistractors({
    prng,
    correctText,
    candidates,
    fallbackPool: [
      {
        mistakeType: 'wrong_formula',
        text: `${formatPercent(rat(p))} profit`,
        rationale: 'Used p% directly as profit.',
      },
    ],
  })

  return {
    topicSlug: 'profit-and-loss',
    difficulty,
    seconds: cfg.seconds,
    seed,
    stem: `A reseller sells ${itemsLabel} at ${formatRupees(sp)} each, gaining ${p}% on the first and losing ${p}% on the second. What is the overall percentage result?`,
    correctText,
    distractors,
    explanation: `Total CP = ${formatRupees(cp1)} + ${formatRupees(cp2)} = ${formatRupees(totalCp)}, Total SP = ${formatRupees(totalSp)}. Loss = ${formatPercent(lossPct)}.`,
    crossCheck: {
      variant: 'hard_equal_sp',
      sp: spVal,
      p,
      cp1Num: cp1.num.toString(),
      cp1Den: cp1.den.toString(),
      cp2Num: cp2.num.toString(),
      cp2Den: cp2.den.toString(),
      lossPctNum: lossPct.num.toString(),
      lossPctDen: lossPct.den.toString(),
    },
  }
}
