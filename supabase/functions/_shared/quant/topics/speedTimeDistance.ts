import { DIFFICULTY_CONFIG } from '../config.ts'
import { formatUnit, makeDigitSwapSlip, selectThreeDistractors } from '../distractors.ts'
import { createPrng } from '../prng.ts'
import { intSqrtExact, rat } from '../rational.ts'
import type {
  Difficulty,
  DistractorCandidate,
  InternalGeneratedQuestion,
} from '../types.ts'

// Pairs where harmonic mean and arithmetic mean are whole numbers, with valid secondary distractors.
export const HARMONIC_SPEED_PAIRS: ReadonlyArray<[number, number]> = [
  [10, 40],
  [20, 80],
  [30, 120],
  [10, 90],
  [24, 72],
  [36, 108],
  [18, 90],
  [12, 60],
]

// Head-start presets satisfying k * s1 = m * (s1 + s2), s1 > s2, and all options exact integers.
const HEADSTART_SPECS: ReadonlyArray<{ s1: number; s2: number; k: number; m: number }> = [
  { s1: 50, s2: 25, k: 3, m: 2 },
  { s1: 60, s2: 30, k: 3, m: 2 },
  { s1: 40, s2: 20, k: 3, m: 2 },
  { s1: 60, s2: 20, k: 4, m: 3 },
  { s1: 48, s2: 24, k: 3, m: 2 },
  { s1: 80, s2: 40, k: 3, m: 2 },
  { s1: 70, s2: 35, k: 3, m: 2 },
  { s1: 45, s2: 15, k: 4, m: 3 },
  { s1: 36, s2: 18, k: 3, m: 2 },
  { s1: 54, s2: 27, k: 3, m: 2 },
  { s1: 72, s2: 24, k: 4, m: 3 },
]

function tryExactSqrt(n: bigint): bigint | null {
  try {
    return intSqrtExact(n)
  } catch {
    return null
  }
}

export function generateSpeedTimeDistanceQuestion(
  seed: number,
  difficulty: Difficulty,
): InternalGeneratedQuestion {
  const prng = createPrng(seed)
  const cfg = DIFFICULTY_CONFIG[difficulty]

  if (difficulty === 'easy') {
    const k = prng.int(1, 7)
    const speedKmh = 18 * k
    const speedMs = 5 * k
    const correctText = formatUnit(rat(speedMs), 'm/s')
    const vehicle = prng.pick([
      'a commuter train',
      'a highway bus',
      'an express van',
      'a delivery truck',
      'a cargo shuttle',
    ])

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(speedMs * 2), 'm/s'),
        rationale: 'Divided by 9 instead of 18 after multiplying by 5.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(speedKmh, 3), 'm/s'),
        rationale: 'Divided km/h by 3 instead of 3.6 during conversion.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(speedKmh, 6), 'm/s'),
        rationale: 'Divided km/h by 6 instead of 3.6 while converting to m/s.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(speedKmh, 2), 'm/s'),
        rationale: 'Divided km/h by 2 instead of 3.6 during mental unit conversion.',
      },
    ]

    const swapSlip = makeDigitSwapSlip({
      sourceValue: BigInt(speedMs),
      correctValue: BigInt(speedMs),
      validate: (v) =>
        v > 0n &&
        v < 80n &&
        v < BigInt(speedKmh) &&
        v !== BigInt(speedMs * 2) &&
        v !== BigInt(speedKmh / 3) &&
        v !== BigInt(speedKmh / 6) &&
        v !== BigInt(speedKmh / 2),
      format: (r) => formatUnit(r, 'm/s'),
      rationalePrefix: 'Transposed two digits after multiplying by 5/18',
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
          text: formatUnit(rat(speedKmh, 9), 'm/s'),
          rationale: 'Divided by 18 and doubled instead of multiplying by 5.',
        },
      ],
    })

    return {
      topicSlug: 'speed-time-distance',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `If ${vehicle} travels at a constant speed of ${speedKmh} km/h, what is its speed in m/s?`,
      correctText,
      distractors,
      explanation: `Speed in m/s = ${speedKmh} × 5/18 = ${speedMs} m/s.`,
      crossCheck: {
        variant: 'easy_convert',
        speedKmh,
        speedMs,
      },
    }
  }

  if (difficulty === 'medium') {
    const [s1, s2] = prng.pick(HARMONIC_SPEED_PAIRS)
    const avgSpeed = (2 * s1 * s2) / (s1 + s2)
    const arithMean = (s1 + s2) / 2
    const correctText = formatUnit(rat(avgSpeed), 'km/h')

    const trip = prng.pick([
      { mover: 'A car drives', leg: 'from town A to town B', adj: "car's" },
      { mover: 'An express bus travels', leg: 'from city P to city Q', adj: "bus's" },
      { mover: 'A delivery van drives', leg: 'from a warehouse to a port', adj: "van's" },
      { mover: 'A shuttle cab runs', leg: 'from a station to an airport', adj: "cab's" },
      { mover: 'A courier truck travels', leg: 'between two logistics hubs', adj: "truck's" },
    ])

    // Arithmetic mean (s1 + s2)/2 is ALWAYS the required trap option.
    const requiredTrap: DistractorCandidate = {
      mistakeType: 'trap',
      text: formatUnit(rat(arithMean), 'km/h'),
      rationale: 'Took the arithmetic mean (s₁ + s₂)/2 instead of the harmonic mean for equal distances.',
    }

    const secondary: DistractorCandidate[] = []
    const geom = tryExactSqrt(BigInt(s1 * s2))
    if (geom !== null) {
      secondary.push({
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(geom), 'km/h'),
        rationale: `Took the geometric mean √(${s1} × ${s2}) = ${geom.toString()} km/h instead of the harmonic mean.`,
      })
    } else if ((s1 * s2) % (s1 + s2) === 0) {
      secondary.push({
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(s1 * s2, s1 + s2), 'km/h'),
        rationale: 'Forgot the factor of 2 in 2s₁s₂/(s₁ + s₂) for the round trip.',
      })
    }

    if (s2 !== 3 * s1 && s2 - s1 > s1 && s2 - s1 < s2) {
      secondary.push({
        mistakeType: 'misread',
        text: formatUnit(rat(s2 - s1), 'km/h'),
        rationale: 'Subtracted the outbound speed from the return speed instead of combining round-trip rates.',
      })
    }

    const swapSlip = makeDigitSwapSlip({
      sourceValue: BigInt(avgSpeed),
      correctValue: BigInt(avgSpeed),
      validate: (v) =>
        v >= BigInt(s1) &&
        v < BigInt(s2) &&
        v !== BigInt(arithMean) &&
        v !== (geom ?? -1n),
      format: (r) => formatUnit(r, 'km/h'),
      rationalePrefix: 'Transposed two digits while reporting the round-trip speed',
    })
    if (swapSlip) {
      secondary.push(swapSlip)
    }

    if (geom !== null && (s1 * s2) % (s1 + s2) === 0) {
      secondary.push({
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(s1 * s2, s1 + s2), 'km/h'),
        rationale: 'Dropped the factor of 2 from the 2d total distance when computing total distance ÷ total time.',
      })
    }

    const usedTexts = new Set<string>([
      correctText.toLowerCase(),
      requiredTrap.text.toLowerCase(),
    ])
    const pickedTwo: DistractorCandidate[] = []
    for (const candidate of prng.shuffle(secondary)) {
      const key = candidate.text.toLowerCase()
      if (usedTexts.has(key)) continue
      usedTexts.add(key)
      pickedTwo.push(candidate)
      if (pickedTwo.length === 2) break
    }

    if (pickedTwo.length < 2) {
      throw new Error(
        `Speed medium could not gather 2 secondary distractors alongside trap for [${s1}, ${s2}]`,
      )
    }

    const distractors = [requiredTrap, ...pickedTwo]

    return {
      topicSlug: 'speed-time-distance',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `${trip.mover} ${trip.leg} at ${s1} km/h and returns along the same route at ${s2} km/h. What is the ${trip.adj} average speed for the entire round trip?`,
      correctText,
      distractors,
      explanation: `Average speed for equal distances = 2 × ${s1} × ${s2} / (${s1} + ${s2}) = ${avgSpeed} km/h.`,
      crossCheck: {
        variant: 'medium_harmonic',
        s1,
        s2,
        avgSpeed,
      },
    }
  }

  // Hard: Opposite-direction relative speed with a k-hour head start.
  const { s1, s2, k, m } = prng.pick(HEADSTART_SPECS)
  const tAfterB = prng.int(m + 2, m + 5)
  const dist = k * s1 + (s1 + s2) * tAfterB
  const correctText = formatUnit(rat(tAfterB), 'hr')

  const trainBHeadStartWrong = (dist - k * s2) / (s1 + s2)

  const candidates: DistractorCandidate[] = [
    {
      mistakeType: 'wrong_formula',
      text: formatUnit(rat(tAfterB + m), 'hr'),
      rationale: `Ignored Train A’s ${k}-hour head start before dividing by the relative speed.`,
    },
    {
      mistakeType: 'misread',
      text: formatUnit(rat(tAfterB + k), 'hr'),
      rationale: 'Reported the total hours since Train A departed instead of since Train B departed.',
    },
    {
      mistakeType: 'misread',
      text: formatUnit(rat(trainBHeadStartWrong), 'hr'),
      rationale: `Subtracted Train B’s ${k}-hour distance instead of Train A’s, swapping which train left early.`,
    },
    {
      mistakeType: 'trap',
      text: formatUnit(rat((dist - k * s1) / (s1 - s2)), 'hr'),
      rationale: 'Subtracted speeds as if both trains moved in the same direction.',
    },
  ]

  const distractors = selectThreeDistractors({
    prng,
    correctText,
    candidates,
    fallbackPool: [
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(tAfterB * 2), 'hr'),
        rationale: 'Doubled the meeting time assuming symmetric coverage.',
      },
    ],
  })

  return {
    topicSlug: 'speed-time-distance',
    difficulty,
    seconds: cfg.seconds,
    seed,
    stem: `Two stations are ${dist} km apart. Train A leaves the first station toward the second at ${s1} km/h. ${k} hours later, Train B leaves the second station toward the first at ${s2} km/h. How many hours after Train B departs will the two trains meet?`,
    correctText,
    distractors,
    explanation: `In ${k} hours, Train A covers ${k * s1} km, leaving ${dist - k * s1} km. Relative speed = ${s1} + ${s2} = ${s1 + s2} km/h. Time = ${dist - k * s1} ÷ ${s1 + s2} = ${tAfterB} hr.`,
    crossCheck: {
      variant: 'hard_headstart',
      s1,
      s2,
      headStartHours: k,
      dist,
      tAfterB,
    },
  }
}
