import { DIFFICULTY_CONFIG } from '../config.ts'
import {
  formatUnit,
  makeDigitSwapSlip,
  makeSubtractionBorrowSlip,
  selectThreeDistractors,
} from '../distractors.ts'
import { createPrng } from '../prng.ts'
import { rat } from '../rational.ts'
import type {
  Difficulty,
  DistractorCandidate,
  InternalGeneratedQuestion,
} from '../types.ts'

export function generateAveragesQuestion(
  seed: number,
  difficulty: Difficulty,
): InternalGeneratedQuestion {
  const prng = createPrng(seed)
  const cfg = DIFFICULTY_CONFIG[difficulty]

  if (difficulty === 'easy') {
    const avg4 = prng.int(28, 68)
    const t = prng.pick([-4, -3, -2, 2, 3, 4])
    const forbiddenOffsets = new Set([Math.abs(t), Math.abs(3 * t), Math.abs(4 * t), Math.abs(5 * t)])
    const validOffsets = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14].filter(
      (v) => !forbiddenOffsets.has(v),
    )
    const d1 = prng.pick(validOffsets)
    const d2 = prng.pick(validOffsets.filter((v) => v !== d1))
    const n1 = avg4 - d1
    const n2 = avg4 + d1
    const n3 = avg4 - d2
    const n4 = avg4 + d2
    const totalAvg = avg4 + t
    const missing = avg4 + 5 * t
    const correctText = formatUnit(rat(missing), 'plain')
    const known = prng.shuffle([n1, n2, n3, n4])
    const knownSet = new Set(known)

    const oppDir = totalAvg * 2 - missing

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(totalAvg), 'plain'),
        rationale: 'Reported the overall average instead of solving for the missing value.',
      },
      {
        mistakeType: 'misread',
        text: formatUnit(rat(avg4), 'plain'),
        rationale: 'Computed the average of the four given numbers instead of finding the fifth.',
      },
      {
        mistakeType: 'trap',
        text: formatUnit(rat(oppDir), 'plain'),
        rationale: 'Applied the deviation in the opposite direction from the average.',
      },
    ]

    const swapSlip = makeDigitSwapSlip({
      sourceValue: BigInt(missing),
      correctValue: BigInt(missing),
      validate: (v) =>
        v > 0n &&
        v <= BigInt(totalAvg * 2) &&
        !knownSet.has(Number(v)) &&
        v !== BigInt(totalAvg) &&
        v !== BigInt(avg4) &&
        v !== BigInt(oppDir),
      format: (r) => formatUnit(r, 'plain'),
      rationalePrefix: 'Transposed two digits while subtracting the known sum',
    })
    const borrowSlip = makeSubtractionBorrowSlip({
      minuend: BigInt(5 * totalAvg),
      subtrahend: BigInt(4 * avg4),
      correctValue: BigInt(missing),
      format: (r) => formatUnit(r, 'plain'),
    })
    const borrowVal = missing + 10
    const borrowOk =
      borrowSlip !== null &&
      borrowVal <= totalAvg * 2 &&
      !knownSet.has(borrowVal) &&
      borrowVal !== totalAvg &&
      borrowVal !== avg4 &&
      borrowVal !== oppDir

    if (swapSlip) {
      candidates.push(swapSlip)
    } else if (borrowOk && borrowSlip) {
      candidates.push(borrowSlip)
    }

    const distractors = selectThreeDistractors({
      prng,
      correctText,
      candidates,
      fallbackPool: [
        {
          mistakeType: 'wrong_formula',
          text: formatUnit(rat(avg4 - t), 'plain'),
          rationale: 'Applied the single-unit deviation in the wrong direction from the known average.',
        },
        {
          mistakeType: 'wrong_formula',
          text: formatUnit(rat(avg4 + 3 * t), 'plain'),
          rationale: 'Multiplied the deviation by 3 instead of 5 total entries.',
        },
      ],
    })

    return {
      topicSlug: 'averages',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `The average of five numbers is ${totalAvg}. Four of the numbers are ${known[0]}, ${known[1]}, ${known[2]}, and ${known[3]}. What is the fifth number?`,
      correctText,
      distractors,
      explanation: `Total sum = 5 × ${totalAvg} = ${5 * totalAvg}. Known sum = ${4 * avg4}. Fifth number = ${5 * totalAvg} - ${4 * avg4} = ${missing}.`,
      crossCheck: {
        variant: 'easy_missing',
        n1: known[0],
        n2: known[1],
        n3: known[2],
        n4: known[3],
        totalAvg,
        missing,
      },
    }
  }

  if (difficulty === 'medium') {
    const n = prng.int(6, 12)
    const oldAvg = prng.int(22, 36)
    const inc = prng.int(2, 4)
    const newcomer = oldAvg + inc * (n + 1)
    const correctText = formatUnit(rat(newcomer), 'years')

    const group = prng.pick(['a study group', 'a cricket squad', 'a project team', 'a robotics club'])

    const wrongSign = oldAvg - inc * (n + 1)

    const candidates: DistractorCandidate[] = [
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(oldAvg + inc * n), 'years'),
        rationale: 'Multiplied the average rise by the old group size instead of the new size.',
      },
      {
        mistakeType: 'trap',
        text: formatUnit(rat(oldAvg + inc), 'years'),
        rationale: 'Assumed the newcomer only needed to equal the new average.',
      },
      {
        mistakeType: 'wrong_formula',
        text: formatUnit(rat(oldAvg + inc + inc * (n + 1)), 'years'),
        rationale: 'Added the total excess to the new average instead of the old average.',
      },
      {
        mistakeType: 'misread',
        text: formatUnit(rat(wrongSign > 0 ? wrongSign : oldAvg - inc), 'years'),
        rationale:
          wrongSign > 0
            ? 'Treated the average as decreasing instead of increasing.'
            : 'Subtracted the average shift instead of applying it upward.',
      },
    ]

    const swapSlip = makeDigitSwapSlip({
      sourceValue: BigInt(newcomer),
      correctValue: BigInt(newcomer),
      validate: (v) =>
        v > BigInt(oldAvg) &&
        v <= 120n &&
        v !== BigInt(oldAvg + inc * n) &&
        v !== BigInt(oldAvg + inc) &&
        v !== BigInt(oldAvg + inc + inc * (n + 1)),
      format: (r) => formatUnit(r, 'years'),
      rationalePrefix: 'Transposed two digits while writing the newcomer’s age',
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
          text: formatUnit(rat(oldAvg + inc * (n - 1)), 'years'),
          rationale: 'Under-counted the group size by 2 when scaling the increase.',
        },
        {
          mistakeType: 'misread',
          text: formatUnit(rat(oldAvg - inc), 'years'),
          rationale: 'Subtracted the increase from the old average.',
        },
      ],
    })

    return {
      topicSlug: 'averages',
      difficulty,
      seconds: cfg.seconds,
      seed,
      stem: `The average age of ${n} members in ${group} is ${oldAvg} years. When a new member joins, the average age increases by ${inc} years. What is the age of the new member?`,
      correctText,
      distractors,
      explanation: `New total = ${n + 1} × (${oldAvg} + ${inc}) = ${(n + 1) * (oldAvg + inc)}. Old total = ${n} × ${oldAvg} = ${n * oldAvg}. Newcomer's age = ${(n + 1) * (oldAvg + inc) - n * oldAvg} years.`,
      crossCheck: {
        variant: 'medium_join',
        n,
        oldAvg,
        inc,
        newcomer,
      },
    }
  }

  // Hard: Correcting a misread digit-swapped score in a recorded mean.
  const entries: ReadonlyArray<{ n: number; actual: number; wrong: number }> = [
    { n: 9, actual: 74, wrong: 47 },
    { n: 9, actual: 85, wrong: 58 },
    { n: 9, actual: 63, wrong: 36 },
    { n: 9, actual: 95, wrong: 59 },
    { n: 12, actual: 84, wrong: 48 },
    { n: 12, actual: 73, wrong: 37 },
    { n: 15, actual: 83, wrong: 38 },
    { n: 15, actual: 94, wrong: 49 },
    { n: 18, actual: 73, wrong: 37 },
    { n: 18, actual: 95, wrong: 59 },
  ]
  const { n, actual, wrong } = prng.pick(entries)
  const diff = actual - wrong
  const delta = diff / n
  const correctAvg = prng.pick([34, 35, 36, 45, 46, 47, 48, 56, 57, 58])
  const recordedAvg = correctAvg - delta
  const correctText = formatUnit(rat(correctAvg), 'plain')

  const candidates: DistractorCandidate[] = [
    {
      mistakeType: 'misread',
      text: formatUnit(rat(recordedAvg + diff), 'plain'),
      rationale: 'Added the total score error without dividing by the number of entries.',
    },
    {
      mistakeType: 'trap',
      text: formatUnit(rat(recordedAvg + delta * 2), 'plain'),
      rationale: 'Double-counted the correction shift.',
    },
    {
      mistakeType: 'wrong_formula',
      text: formatUnit(rat(recordedAvg - delta), 'plain'),
      rationale: 'Subtracted the correction instead of adding it.',
    },
  ]

  const swapSlip = makeDigitSwapSlip({
    sourceValue: BigInt(correctAvg),
    correctValue: BigInt(correctAvg),
    validate: (v) =>
      v > BigInt(recordedAvg) &&
      v <= 100n &&
      v !== BigInt(recordedAvg + diff) &&
      v !== BigInt(recordedAvg + delta * 2),
    format: (r) => formatUnit(r, 'plain'),
    rationalePrefix: 'Transposed two digits while writing the corrected average',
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
        text: formatUnit(rat(recordedAvg - diff), 'plain'),
        rationale: 'Subtracted the full raw score error.',
      },
    ],
  })

  return {
    topicSlug: 'averages',
    difficulty,
    seconds: cfg.seconds,
    seed,
    stem: `The average score of ${n} students in a quiz was recorded as ${recordedAvg}. Later, it was found that a score of ${actual} was mistakenly entered as ${wrong}. What is the correct average score?`,
    correctText,
    distractors,
    explanation: `Error = ${actual} - ${wrong} = +${diff}. Change in average = ${diff} ÷ ${n} = +${delta}. Correct average = ${recordedAvg} + ${delta} = ${correctAvg}.`,
    crossCheck: {
      variant: 'hard_correction',
      n,
      recordedAvg,
      actual,
      wrong,
      correctAvg,
    },
  }
}
