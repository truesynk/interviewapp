import { DIFFICULTY_CONFIG } from '../config.ts'
import {
  formatRatio,
  formatRupees,
  makeDigitSwapSlip,
  makeDroppedCarrySlip,
  selectThreeDistractors,
} from '../distractors.ts'
import { createPrng } from '../prng.ts'
import { gcdBigInt, rat, ratDiv, ratMul } from '../rational.ts'
import type {
  Difficulty,
  DistractorCandidate,
  InternalGeneratedQuestion,
} from '../types.ts'

const CHAIN_TUPLES: ReadonlyArray<[number, number, number, number]> = [
  [2, 3, 4, 5],
  [3, 4, 6, 7],
  [2, 5, 3, 4],
  [3, 2, 5, 4],
  [4, 3, 2, 5],
  [3, 5, 2, 3],
  [5, 4, 3, 2],
  [2, 3, 5, 7],
  [4, 5, 3, 7],
  [5, 6, 4, 3],
  [2, 7, 5, 4],
  [3, 7, 5, 6],
  [4, 7, 5, 3],
  [5, 7, 3, 4],
  [6, 5, 7, 4],
  [7, 4, 6, 5],
  [3, 8, 5, 4],
  [5, 8, 4, 7],
  [7, 5, 4, 3],
  [7, 3, 4, 5],
  [2, 9, 3, 5],
  [4, 9, 3, 7],
  [5, 9, 3, 2],
  [7, 6, 5, 4],
  [8, 5, 3, 4],
  [5, 2, 3, 7],
  [4, 3, 7, 5],
  [3, 5, 7, 2],
]

const HARD_SHIFT_PRESETS: ReadonlyArray<{ a: number; b: number; m: number; k: number }> = [
  { a: 2, b: 3, m: 6, k: 12 },
  { a: 2, b: 3, m: 8, k: 12 },
  { a: 2, b: 3, m: 12, k: 16 },
  { a: 3, b: 5, m: 5, k: 10 },
  { a: 3, b: 5, m: 7, k: 14 },
  { a: 3, b: 5, m: 9, k: 18 },
  { a: 3, b: 4, m: 6, k: 12 },
  { a: 3, b: 4, m: 8, k: 16 },
  { a: 3, b: 4, m: 9, k: 18 },
  { a: 4, b: 5, m: 7, k: 14 },
  { a: 4, b: 5, m: 9, k: 18 },
  { a: 4, b: 5, m: 11, k: 22 },
  { a: 3, b: 7, m: 6, k: 12 },
  { a: 3, b: 7, m: 8, k: 16 },
  { a: 5, b: 6, m: 6, k: 12 },
  { a: 5, b: 6, m: 9, k: 18 },
  { a: 2, b: 5, m: 7, k: 14 },
  { a: 2, b: 5, m: 9, k: 18 },
  { a: 4, b: 7, m: 6, k: 12 },
  { a: 4, b: 7, m: 8, k: 16 },
  { a: 5, b: 8, m: 4, k: 8 },
  { a: 5, b: 8, m: 7, k: 14 },
  { a: 5, b: 7, m: 5, k: 10 },
  { a: 5, b: 7, m: 8, k: 16 },
  { a: 3, b: 8, m: 6, k: 12 },
  { a: 4, b: 9, m: 6, k: 12 },
  { a: 2, b: 7, m: 6, k: 12 },
]

export function generateRatioAndProportionQuestion(
  seed: number,
  difficulty: Difficulty,
): InternalGeneratedQuestion {
  const prng = createPrng(seed)
  const cfg = DIFFICULTY_CONFIG[difficulty]

  if (difficulty === 'easy') {
    const pairs: ReadonlyArray<[number, number]> = [
      [3, 2],
      [4, 3],
      [5, 2],
      [5, 3],
      [7, 3],
      [5, 4],
      [7, 5],
      [8, 3],
      [7, 2],
    ]
    const [a, b] = prng.pick(pairs)
    const sum = a + b
    const u = prng.int(12, 45)
    const unit = u * 10
    const total = unit * sum
    const larger = a * unit
    const smaller = b * unit
    const correctText = formatRupees(rat(larger))

    const context = prng.pick([
      'a project bonus',
      'a prize pool',
      'a freelance payout',
      'a stall profit',
    ])

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'misread',
        text: formatRupees(rat(smaller)),
        rationale: 'Reported the smaller share instead of the larger share.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatRupees(ratDiv(rat(total), rat(2))),
        rationale: 'Split the total equally instead of using the ratio.',
      },
      {
        mistakeType: 'trap',
        text: formatRupees(rat((a - b) * unit)),
        rationale: 'Reported the difference between the two shares.',
      },
    ]

    const droppedSlip = makeDroppedCarrySlip({
      factor: a,
      operand: u,
      scale: 10,
      correctValue: BigInt(larger),
      format: formatRupees,
      rationale: `Dropped a tens carry while multiplying ${a} × ${unit} for the larger share.`,
    })
    const swapSlip = makeDigitSwapSlip({
      sourceValue: BigInt(larger),
      correctValue: BigInt(larger),
      validate: (v) =>
        v > BigInt(total) / 5n &&
        v < BigInt(total) &&
        v !== BigInt(smaller) &&
        v !== BigInt(total / 2) &&
        v !== BigInt((a - b) * unit),
      format: formatRupees,
      rationalePrefix: 'Transposed two digits while writing the larger share',
    })
    if (
      droppedSlip &&
      droppedSlip.text !== formatRupees(rat(smaller)) &&
      droppedSlip.text !== formatRupees(ratDiv(rat(total), rat(2))) &&
      droppedSlip.text !== formatRupees(rat((a - b) * unit))
    ) {
      candidates.push(droppedSlip)
    } else if (swapSlip) {
      candidates.push(swapSlip)
    }

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: [
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(rat(total - unit)),
          rationale: 'Subtracted one ratio part from the total instead of multiplying the larger ratio term.',
        },
        {
          mistakeType: 'wrong_formula',
          text: formatRupees(rat(unit)),
          rationale: 'Found the value of one ratio part without multiplying by the larger term.',
        },
      ],
    })

    return {
      topicSlug: 'ratio-and-proportion',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `If ${context} of ${formatRupees(rat(total))} is divided between two partners in the ratio ${a}:${b}, what is the larger share?`,
      correctText,
      distractors,
      explanation: `Total parts = ${a} + ${b} = ${sum}. One part = ${formatRupees(rat(total))} ÷ ${sum} = ${formatRupees(rat(unit))}. Larger share = ${a} × ${formatRupees(rat(unit))} = ${correctText}.`,
      crossCheck: {
        variant: 'easy_split',
        total,
        a,
        b,
        larger,
        smaller,
      },
    }
  }

  if (difficulty === 'medium') {
    const [a, b, c, d] = prng.pick(CHAIN_TUPLES)
    const [t1, t2, t3] = prng.pick([
      ['A', 'B', 'C'],
      ['P', 'Q', 'R'],
      ['X', 'Y', 'Z'],
    ])
    const phrasing = prng.pick([
      `If ${t1}:${t2} = ${a}:${b} and ${t2}:${t3} = ${c}:${d}, what is the ratio ${t1}:${t3} in simplest form?`,
      `In a blended mix, the ratio of component ${t1} to ${t2} is ${a}:${b} and ${t2} to ${t3} is ${c}:${d}. What is ${t1}:${t3} in simplest form?`,
      `At a company, staff counts satisfy ${t1}:${t2} = ${a}:${b} and ${t2}:${t3} = ${c}:${d}. What is the ratio ${t1}:${t3} in simplest form?`,
    ])

    const rawA = BigInt(a * c)
    const rawC = BigInt(b * d)
    const g = gcdBigInt(rawA, rawC)
    const redA = rawA / g
    const redC = rawC / g
    const correctText = formatRatio(rawA, rawC)

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'wrong_formula',
        text: formatRatio(BigInt(a), BigInt(d)),
        rationale: `Combined ${t1} and ${t3} directly using outer terms without aligning the middle term ${t2}.`,
      },
      {
        mistakeType: 'misread',
        text: formatRatio(rawC, rawA),
        rationale: `Gave the inverted ratio ${t3}:${t1} instead of ${t1}:${t3}.`,
      },
      {
        mistakeType: 'trap',
        text: formatRatio(BigInt(a * d), BigInt(b * c)),
        rationale: 'Cross-multiplied the outer and inner terms in reverse.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatRatio(BigInt(a + c), BigInt(b + d)),
        rationale: 'Added corresponding ratio terms instead of multiplying them across the common middle term.',
      },
    ]

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: [
        {
          mistakeType: 'wrong_formula',
          text: `${(redA * 2n).toString()}:${redC.toString()}`,
          rationale: `Doubled only the ${t1} term while scaling to match ${t2}.`,
        },
        {
          mistakeType: 'trap',
          text: formatRatio(BigInt(a * b), BigInt(c * d)),
          rationale: `Multiplied within each ratio instead of chaining across ${t2}.`,
        },
      ],
    })

    return {
      topicSlug: 'ratio-and-proportion',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: phrasing,
      correctText,
      distractors,
      explanation: `${t1}:${t3} = (${t1}/${t2}) × (${t2}/${t3}) = (${a}/${b}) × (${c}/${d}) = ${a * c}/${b * d} = ${correctText}.`,
      crossCheck: {
        variant: 'medium_chain',
        a,
        b,
        c,
        d,
        redA: redA.toString(),
        redC: redC.toString(),
      },
    }
  }

  // Hard: Two numbers in ratio a:b; adding k to each yields ratio c:d. Find larger original number.
  const { a, b, m, k } = prng.pick(HARD_SHIFT_PRESETS)
  const x = a * m
  const y = b * m
  const g2 = gcdBigInt(BigInt(x + k), BigInt(y + k))
  const c = Number(BigInt(x + k) / g2)
  const d = Number(BigInt(y + k) / g2)
  const correctText = `${y}`

  const candidates: DistractorCandidate[] = [
    {
      mistakeType: 'misread',
      text: `${x}`,
      rationale: 'Reported the smaller original number instead of the larger.',
    },
    {
      mistakeType: 'trap',
      text: `${y + k}`,
      rationale: 'Reported the larger number after adding the shift.',
    },
    {
      mistakeType: 'wrong_formula',
      text: `${b * k}`,
      rationale: 'Multiplied the larger ratio term by the added amount instead of solving for the unit multiplier.',
    },
  ]

  const swapSlip = makeDigitSwapSlip({
    sourceValue: BigInt(y),
    correctValue: BigInt(y),
    validate: (v) =>
      v > 0n &&
      v <= BigInt((y + k) * 2) &&
      v !== BigInt(x) &&
      v !== BigInt(y + k) &&
      v !== BigInt(b * k),
    format: (r) => r.num.toString(),
    rationalePrefix: 'Transposed two digits while copying the larger original number',
  })
  if (swapSlip) {
    candidates.push(swapSlip)
  }

  const distractors = selectThreeDistractors({
    prng,
    correctText,
    candidates,
    fallbackPool: [
      {
        mistakeType: 'misread',
        text: `${(a + b) * m}`,
        rationale: 'Computed the sum of both original numbers instead of the larger one.',
      },
      {
        mistakeType: 'trap',
        text: `${x + k}`,
        rationale: 'Reported the smaller shifted number.',
      },
    ],
  })

  const scaledCheck = ratMul(rat(b), rat(m))

  return {
    topicSlug: 'ratio-and-proportion',
    difficulty,
    seconds: cfg.seconds,
    seed,
    stem: `Two numbers are in the ratio ${a}:${b}. When ${k} is added to each number, the new ratio becomes ${c}:${d}. What is the larger original number?`,
    correctText,
    distractors,
    explanation: `Let the numbers be ${a}m and ${b}m. From (${a}m + ${k})/(${b}m + ${k}) = ${c}/${d}, solving gives m = ${m}. Larger number = ${b} × ${m} = ${scaledCheck.num.toString()}.`,
    crossCheck: {
      variant: 'hard_shift',
      a,
      b,
      c,
      d,
      k,
      x,
      y,
    },
  }
}
