import { DIFFICULTY_CONFIG } from '../config.ts'
import { formatUnit, makeDigitSwapSlip, selectThreeDistractors } from '../distractors.ts'
import { createPrng } from '../prng.ts'
import { rat } from '../rational.ts'
import type {
  Difficulty,
  DistractorCandidate,
  InternalGeneratedQuestion,
} from '../types.ts'

// Small, friendly pairs (a, b) where a*b/(a+b) is a whole integer, min(a, b) is even, and together is even.
export const EASY_WORK_PAIRS: ReadonlyArray<[number, number]> = [
  [10, 15],
  [20, 30],
  [16, 48],
  [12, 60],
  [14, 35],
  [10, 40],
  [20, 80],
  [24, 72],
  [30, 45],
]

// Pairs (a, b) with a > 2 * together and exact whole-number times.
export const MEDIUM_WORK_PAIRS: ReadonlyArray<[number, number]> = [
  [48, 16],
  [72, 24],
  [84, 28],
  [60, 15],
  [40, 10],
  [60, 20],
  [72, 36],
  [96, 48],
  [36, 12],
  [24, 12],
  [36, 18],
  [48, 24],
  [60, 30],
  [60, 12],
  [90, 18],
]

// Pairs (fill, drain) where drain != 2*fill, and both (fill*drain)/(drain-fill) & (fill*drain)/(fill+drain) are integers.
export const PIPE_LEAK_PAIRS: ReadonlyArray<[number, number]> = [
  [8, 24],
  [12, 36],
  [16, 48],
  [24, 72],
  [12, 60],
  [10, 15],
  [20, 30],
  [30, 45],
  [4, 12],
  [20, 60],
  [15, 60],
  [40, 60],
]

export function generateTimeAndWorkQuestion(
  seed: number,
  difficulty: Difficulty,
): InternalGeneratedQuestion {
  const prng = createPrng(seed)
  const cfg = DIFFICULTY_CONFIG[difficulty]

  if (difficulty === 'easy') {
    const [pA, pB] = prng.pick(EASY_WORK_PAIRS)
    const [a, b] = prng.int(0, 1) === 0 ? [pA, pB] : [pB, pA]
    const together = (a * b) / (a + b)
    const fastest = Math.min(a, b)
    const correctText = formatUnit(rat(together), 'days')

    const [nameA, nameB] = prng.pick([
      ['Aarav', 'Bhavna'],
      ['Kiran', 'Meera'],
      ['Rohan', 'Sana'],
      ['Dev', 'Nisha'],
    ])
    const taskName = prng.pick(['a task', 'a painting job', 'an inventory audit'])

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'trap',
        text: formatUnit(rat(fastest, 2), 'days'),
        rationale: 'Assumed two workers finish in half the faster worker’s days instead of summing rates.',
      },
      {
        mistakeType: 'misread',
        text: formatUnit(rat(fastest - together), 'days'),
        rationale: 'Reported days saved relative to the faster worker instead of combined days.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(together, 2), 'days'),
        rationale: 'Divided the combined duration by 2 after summing rates.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(a + b), 'days'),
        rationale: 'Added the two individual durations instead of adding daily work rates.',
      },
    ]

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: [
        {
          mistakeType: 'wrong_formula',
          text: formatUnit(rat(a + b, 2), 'days'),
          rationale: 'Averaged both individual durations instead of adding rates.',
        },
      ],
    })

    return {
      topicSlug: 'time-and-work',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `${nameA} can complete ${taskName} in ${a} days, and ${nameB} can complete the same job in ${b} days. Working together, how many days will they take to finish it?`,
      correctText,
      distractors,
      explanation: `Combined rate = 1/${a} + 1/${b} = ${a + b}/${a * b} = 1/${together} job/day. So they finish in ${correctText}.`,
      crossCheck: {
        variant: 'easy_together',
        a,
        b,
        together,
      },
    }
  }

  if (difficulty === 'medium') {
    const [a, b] = prng.pick(MEDIUM_WORK_PAIRS)
    const together = (a * b) / (a + b)
    const correctText = formatUnit(rat(b), 'days')
    const misreadVal = together * 2 !== b ? together * 2 : b * 2

    const [nameA, nameB] = prng.pick([
      ['Priya', 'Vikram'],
      ['Ananya', 'Kabir'],
      ['Neha', 'Arjun'],
      ['Tara', 'Rohan'],
    ])
    const taskName = prng.pick(['a task', 'a wiring job', 'a software sprint'])

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(a - together), 'days'),
        rationale: 'Subtracted the times directly instead of subtracting daily work rates.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(a + together), 'days'),
        rationale: `Added the combined duration and ${nameA}’s solo duration instead of subtracting rates.`,
      },
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(misreadVal), 'days'),
        rationale: 'Doubled the combined duration assuming equal worker contributions.',
      },
      {
        mistakeType: 'misread',
        text: formatUnit(rat(a), 'days'),
        rationale: `Reported ${nameA}’s solo time instead of solving for ${nameB}.`,
      },
    ]

    const swapSlip = makeDigitSwapSlip({
      sourceValue: BigInt(b),
      correctValue: BigInt(b),
      validate: (v) =>
        v > BigInt(together) &&
        v <= BigInt(a * 3) &&
        v !== BigInt(a - together) &&
        v !== BigInt(a + together) &&
        v !== BigInt(misreadVal) &&
        v !== BigInt(a),
      format: (r) => formatUnit(r, 'days'),
      rationalePrefix: 'Transposed two digits while solving for the single worker’s duration',
    })
    if (swapSlip) {
      candidates.splice(3, 0, swapSlip)
    }

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: [
        {
          mistakeType: 'wrong_formula',
          text: formatUnit(rat(b * 3), 'days'),
          rationale: 'Multiplied the isolated duration by 3 when clearing the rate fraction.',
        },
        {
          mistakeType: 'wrong_formula',
          text: formatUnit(rat(b * 2), 'days'),
          rationale: 'Doubled the final inverted duration assuming split workload.',
        },
      ],
    })

    return {
      topicSlug: 'time-and-work',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `Together, ${nameA} and ${nameB} can finish ${taskName} in ${together} days. ${nameA} alone can finish it in ${a} days. How many days would ${nameB} alone take to finish it?`,
      correctText,
      distractors,
      explanation: `${nameB}'s rate = 1/${together} - 1/${a} = 1/${b} job/day. Therefore ${nameB} alone takes ${correctText}.`,
      crossCheck: {
        variant: 'medium_alone',
        a,
        together,
        b,
      },
    }
  }

  // Hard: Inlet pipe fills in fill hr, drain empties in drain hr. Net time to fill.
  const [fill, drain] = prng.pick(PIPE_LEAK_PAIRS)
  const net = (fill * drain) / (drain - fill)
  const addedRateTime = (fill * drain) / (fill + drain)
  const container = prng.pick([
    { inlet: 'An inlet pipe', outlet: 'a drain pipe at the bottom', tank: 'tank' },
    { inlet: 'A supply tap', outlet: 'an outlet valve', tank: 'cistern' },
    { inlet: 'A feeder pipe', outlet: 'a leak near the base', tank: 'reservoir' },
    { inlet: 'A main hose', outlet: 'a drainage pipe', tank: 'sump' },
  ])

  const correctText = formatUnit(rat(net), 'hr')

  const candidates: DistractorCandidate[] = [
    {
      mistakeType: 'wrong_formula',
      text: formatUnit(rat(fill + drain), 'hr'),
      rationale: 'Added the two durations instead of subtracting hourly rates.',
    },
    {
      mistakeType: 'misread',
      text: formatUnit(rat(drain), 'hr'),
      rationale: 'Reported the drain’s emptying time instead of the net filling time.',
    },
    {
      mistakeType: 'wrong_formula',
      text: formatUnit(rat(addedRateTime), 'hr'),
      rationale: 'Added the drain rate to the inlet rate instead of subtracting it.',
    },
  ]

  const swapSlip = makeDigitSwapSlip({
    sourceValue: BigInt(net),
    correctValue: BigInt(net),
    validate: (v) =>
      v > BigInt(fill) &&
      v !== BigInt(drain) &&
      v !== BigInt(fill + drain) &&
      v !== BigInt(fill * 2),
    format: (r) => formatUnit(r, 'hr'),
    rationalePrefix: 'Transposed two digits when converting the net rate to hours',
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
        text: formatUnit(rat(fill * 2), 'hr'),
        rationale: `Doubled the inlet time (${fill} → ${fill * 2} hr) instead of inverting (1/${fill} - 1/${drain}).`,
      },
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(net + drain), 'hr'),
        rationale: 'Added the drain hours onto the net filling time.',
      },
    ],
  })

  return {
    topicSlug: 'time-and-work',
    difficulty,
    seconds: cfg.seconds,
    seed,
    stem: `${container.inlet} can fill an empty ${container.tank} in ${fill} hours, while ${container.outlet} can empty the full ${container.tank} in ${drain} hours. If both are open when the ${container.tank} is empty, how long will it take to fill completely?`,
    correctText,
    distractors,
    explanation: `Net fill rate = 1/${fill} - 1/${drain} = 1/${net} ${container.tank}/hr. Time to fill = ${correctText}.`,
    crossCheck: {
      variant: 'hard_pipe_leak',
      fill,
      drain,
      net,
    },
  }
}
