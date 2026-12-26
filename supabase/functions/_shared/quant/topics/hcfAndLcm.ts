import { DIFFICULTY_CONFIG } from '../config.ts'
import { formatUnit, makeDigitSwapSlip, selectThreeDistractors } from '../distractors.ts'
import { createPrng } from '../prng.ts'
import { lcmBigInt, rat } from '../rational.ts'
import type {
  Difficulty,
  DistractorCandidate,
  InternalGeneratedQuestion,
} from '../types.ts'

// Composite HCF values with two distinct proper common divisors d1, d2 strictly between 1 and g.
const HCF_SPECS: ReadonlyArray<{ g: number; d1: number; d2: number }> = [
  { g: 6, d1: 3, d2: 2 },
  { g: 8, d1: 4, d2: 2 },
  { g: 10, d1: 5, d2: 2 },
  { g: 12, d1: 6, d2: 4 },
  { g: 14, d1: 7, d2: 2 },
  { g: 15, d1: 5, d2: 3 },
  { g: 18, d1: 9, d2: 6 },
  { g: 20, d1: 10, d2: 5 },
  { g: 24, d1: 12, d2: 8 },
]

// Coprime pairs (p, q) where 2 <= q - p <= p so |b - a| lies strictly in (g, a] for HCF traps.
const HCF_COPRIME_PAIRS: ReadonlyArray<[number, number]> = [
  [3, 5],
  [4, 7],
  [5, 7],
  [5, 8],
  [7, 11],
]

// Pairs (p, q) with p >= 3, q >= 4 for medium product-identity problems.
const MEDIUM_COPRIME_PAIRS: ReadonlyArray<[number, number]> = [
  [3, 4],
  [3, 5],
  [4, 5],
  [5, 6],
  [4, 7],
  [5, 7],
]

const LCM_COPRIME_PAIRS: ReadonlyArray<[number, number]> = [
  [2, 3],
  [3, 4],
  [3, 5],
  [4, 5],
  [5, 6],
  [4, 7],
  [5, 7],
]

// Triples where lcm(a, b) >= max(a, b, c) and lcm(a, b) < lcm(a, b, c).
const TRIPLE_LCM_SETS: ReadonlyArray<[number, number, number]> = [
  [4, 6, 10],
  [10, 15, 20],
  [10, 15, 25],
  [9, 15, 18],
  [12, 18, 20],
  [8, 12, 15],
  [6, 15, 20],
  [8, 10, 12],
  [14, 21, 30],
  [9, 12, 15],
]

export function generateHcfAndLcmQuestion(
  seed: number,
  difficulty: Difficulty,
): InternalGeneratedQuestion {
  const prng = createPrng(seed)
  const cfg = DIFFICULTY_CONFIG[difficulty]

  if (difficulty === 'easy') {
    const askHcf = prng.int(0, 1) === 0

    if (askHcf) {
      const { g, d1, d2 } = prng.pick(HCF_SPECS)
      const [p, q] = prng.pick(HCF_COPRIME_PAIRS)
      const a = g * p
      const b = g * q
      const lcmVal = g * p * q
      const correctText = formatUnit(rat(g), 'plain')

      const candidates: DistractorCandidate[] = [
        {
          mistakeType: 'wrong_formula',
          text: formatUnit(rat(d2), 'plain'),
          rationale: `Selected common factor ${d2}, which divides both ${a} and ${b}, instead of the highest common factor ${g}.`,
        },
        {
          mistakeType: 'trap',
          text: formatUnit(rat(Math.abs(b - a)), 'plain'),
          rationale: 'Used the difference (b - a) without checking whether it divides both numbers.',
        },
        {
          mistakeType: 'wrong_formula',
          text: formatUnit(rat(d1), 'plain'),
          rationale: `Stopped factoring common prime divisors early (found common factor ${d1} instead of ${g}).`,
        },
        {
          mistakeType: 'misread',
          text: formatUnit(rat(lcmVal), 'plain'),
          rationale: 'Found the LCM instead of the HCF.',
        },
      ]

      const distractors = selectThreeDistractors({
        prng,
        correctText,
        candidates,
        fallbackPool: [
          {
            mistakeType: 'trap',
            text: formatUnit(rat(a), 'plain'),
            rationale: 'Picked the smaller input number.',
          },
        ],
      })

      return {
        topicSlug: 'hcf-and-lcm',
        difficulty,
        seconds: cfg.seconds,
        seed,
        stem: `What is the Highest Common Factor (HCF) of ${a} and ${b}?`,
        correctText,
        distractors,
        explanation: `${a} = ${g} × ${p} and ${b} = ${g} × ${q}, where ${p} and ${q} share no common factor > 1. So HCF = ${g}.`,
        crossCheck: {
          variant: 'easy_hcf',
          a,
          b,
          expected: g,
        },
      }
    }

    const [p, q] = prng.pick(LCM_COPRIME_PAIRS)
    const g = prng.pick([3, 4, 5, 6, 8, 9])
    const a = g * p
    const b = g * q
    const lcmVal = g * p * q
    const correctText = formatUnit(rat(lcmVal), 'plain')
    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(a * b), 'plain'),
        rationale: 'Multiplied the two numbers without dividing by their HCF.',
      },
      {
        mistakeType: 'trap',
        text: formatUnit(rat(a + b), 'plain'),
        rationale: 'Added the two numbers instead of finding their least common multiple.',
      },
      {
        mistakeType: 'misread',
        text: formatUnit(rat(g), 'plain'),
        rationale: 'Found the HCF instead of the LCM.',
      },
    ]

    const swapSlip = makeDigitSwapSlip({
      sourceValue: BigInt(lcmVal),
      correctValue: BigInt(lcmVal),
      validate: (v) =>
        v >= BigInt(Math.max(a, b)) &&
        v <= BigInt(a * b) &&
        v !== BigInt(a * b) &&
        v !== BigInt(a + b),
      format: (r) => formatUnit(r, 'plain'),
      rationalePrefix: 'Transposed two digits while writing the LCM',
    })
    if (swapSlip) {
      candidates.splice(2, 0, swapSlip)
    }

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: [
        {
          mistakeType: 'wrong_formula',
          text: formatUnit(rat(lcmVal * 2), 'plain'),
          rationale: 'Counted a shared factor of 2 twice while multiplying prime powers.',
        },
        {
          mistakeType: 'trap',
          text: formatUnit(rat(b), 'plain'),
          rationale: 'Picked the larger input number.',
        },
      ],
    })

    return {
      topicSlug: 'hcf-and-lcm',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `What is the Least Common Multiple (LCM) of ${a} and ${b}?`,
      correctText,
      distractors,
      explanation: `LCM(${a}, ${b}) = (${a} × ${b}) ÷ HCF(${a}, ${b}) = ${a * b} ÷ ${g} = ${lcmVal}.`,
      crossCheck: {
        variant: 'easy_lcm',
        a,
        b,
        expected: lcmVal,
      },
    }
  }

  if (difficulty === 'medium') {
    const [p, q] = prng.pick(MEDIUM_COPRIME_PAIRS)
    const g = prng.int(4, 9)
    const a = g * p
    const b = g * q
    const l = g * p * q
    const correctText = formatUnit(rat(b), 'plain')
    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'misread',
        text: formatUnit(rat(q), 'plain'),
        rationale: 'Divided LCM by the first number and forgot to multiply by the HCF.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(p * q), 'plain'),
        rationale: 'Computed LCM ÷ HCF without incorporating the known number.',
      },
      {
        mistakeType: 'trap',
        text: formatUnit(rat(l - a), 'plain'),
        rationale: 'Subtracted the known number from the LCM instead of using HCF × LCM = a × b.',
      },
    ]

    const swapSlip = makeDigitSwapSlip({
      sourceValue: BigInt(b),
      correctValue: BigInt(b),
      validate: (v) =>
        v >= 1n &&
        v <= BigInt(l) &&
        v !== BigInt(q) &&
        v !== BigInt(p * q) &&
        v !== BigInt(l - a),
      format: (r) => formatUnit(r, 'plain'),
      rationalePrefix: `Transposed two digits while solving (${g} × ${l}) ÷ ${a}`,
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
          mistakeType: 'wrong_formula',
          text: formatUnit(rat(b * 2), 'plain'),
          rationale: 'Kept an extra factor of 2 during the prime-factor division.',
        },
        {
          mistakeType: 'misread',
          text: formatUnit(rat(a), 'plain'),
          rationale: 'Reported the given input number instead of solving for the other number.',
        },
      ],
    })

    return {
      topicSlug: 'hcf-and-lcm',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `The HCF and LCM of two numbers are ${g} and ${l}, respectively. If one of the numbers is ${a}, what is the other number?`,
      correctText,
      distractors,
      explanation: `Using HCF × LCM = first × second: (${g} × ${l}) ÷ ${a} = ${b}.`,
      crossCheck: {
        variant: 'medium_relation',
        g,
        l,
        a,
        b,
      },
    }
  }

  // Hard: Three synchronized beacons/timers via LCM.
  const [a, b, c] = prng.pick(TRIPLE_LCM_SETS)
  const maxInput = Math.max(a, b, c)
  const lcmAB = Number(lcmBigInt(BigInt(a), BigInt(b)))
  const lcmAll = Number(lcmBigInt(BigInt(lcmAB), BigInt(c)))
  const correctText = formatUnit(rat(lcmAll), 's')
  const device = prng.pick([
    'Three traffic signals change',
    'Three sensor beacons flash',
    'Three warehouse buzzers beep',
    'Three automated valves pulse',
  ])

  const halfSlipValid =
    lcmAll % 2 === 0 &&
    lcmAll / 2 >= maxInput &&
    lcmAll / 2 !== lcmAB &&
    lcmAll / 2 !== a + b + c
  const slipVal = halfSlipValid ? lcmAll / 2 : lcmAll * 2
  const slipRationale = halfSlipValid
    ? 'Dropped a factor of 2 while combining the highest prime powers.'
    : 'Included an extra factor of 2 while combining the prime factorizations.'

  const candidates: DistractorCandidate[] = [
    {
      mistakeType: 'wrong_formula',
      text: formatUnit(rat(lcmAB * c), 's'),
      rationale: 'Multiplied LCM(a, b) directly by c without removing their common factor.',
    },
    {
      mistakeType: 'trap',
      text: formatUnit(rat(a + b + c), 's'),
      rationale: 'Added the three intervals instead of computing their LCM.',
    },
    {
      mistakeType: 'misread',
      text: formatUnit(rat(lcmAB), 's'),
      rationale: 'Computed the LCM of only the first two intervals.',
    },
    {
      mistakeType: 'wrong_formula',
      text: formatUnit(rat(slipVal), 's'),
      rationale: slipRationale,
    },
  ]

  const distractors = selectThreeDistractors({
    prng,
    correctText,
    candidates,
    fallbackPool: [
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(lcmAll * 2), 's'),
        rationale: 'Included an extra factor of 2 while combining prime powers.',
      },
      {
        mistakeType: 'misread',
        text: formatUnit(rat(Number(lcmBigInt(BigInt(b), BigInt(c)))), 's'),
        rationale: 'Computed the LCM of only the last two intervals.',
      },
    ],
  })

  return {
    topicSlug: 'hcf-and-lcm',
    difficulty,
    seconds: cfg.seconds,
    seed,
    stem: `${device} every ${a} seconds, ${b} seconds, and ${c} seconds, respectively. If they activate together now, after how many seconds will they next activate together?`,
    correctText,
    distractors,
    explanation: `LCM(${a}, ${b}) = ${lcmAB}, and LCM(${lcmAB}, ${c}) = ${lcmAll} seconds.`,
    crossCheck: {
      variant: 'hard_three_lcm',
      a,
      b,
      c,
      expected: lcmAll,
    },
  }
}
