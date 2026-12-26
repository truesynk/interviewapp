import { generateAveragesQuestion } from './topics/averages.ts'
import { generateCompoundInterestQuestion } from './topics/compoundInterest.ts'
import { generateDiscountQuestion } from './topics/discount.ts'
import { generateHcfAndLcmQuestion } from './topics/hcfAndLcm.ts'
import { generatePercentagesQuestion } from './topics/percentages.ts'
import { generateProfitAndLossQuestion } from './topics/profitAndLoss.ts'
import { generateRatioAndProportionQuestion } from './topics/ratioAndProportion.ts'
import { generateSimpleInterestQuestion } from './topics/simpleInterest.ts'
import { generateSpeedTimeDistanceQuestion } from './topics/speedTimeDistance.ts'
import { generateTimeAndWorkQuestion } from './topics/timeAndWork.ts'
import {
  DIFFICULTIES,
  QUANT_TOPIC_SLUGS,
  type Difficulty,
  type InternalGeneratedQuestion,
  type QuantTopicSlug,
  type TopicGenerator,
} from './types.ts'

export const QUANT_GENERATORS: Readonly<Record<QuantTopicSlug, TopicGenerator>> = {
  percentages: generatePercentagesQuestion,
  'profit-and-loss': generateProfitAndLossQuestion,
  discount: generateDiscountQuestion,
  'simple-interest': generateSimpleInterestQuestion,
  'compound-interest': generateCompoundInterestQuestion,
  'ratio-and-proportion': generateRatioAndProportionQuestion,
  averages: generateAveragesQuestion,
  'time-and-work': generateTimeAndWorkQuestion,
  'speed-time-distance': generateSpeedTimeDistanceQuestion,
  'hcf-and-lcm': generateHcfAndLcmQuestion,
}

export function isQuantTopicSlug(value: unknown): value is QuantTopicSlug {
  return (
    typeof value === 'string' &&
    (QUANT_TOPIC_SLUGS as readonly string[]).includes(value)
  )
}

export function isDifficulty(value: unknown): value is Difficulty {
  return (
    typeof value === 'string' &&
    (DIFFICULTIES as readonly string[]).includes(value)
  )
}

export function generateQuantQuestion(
  topicSlug: QuantTopicSlug,
  difficulty: Difficulty,
  seed: number,
): InternalGeneratedQuestion {
  return QUANT_GENERATORS[topicSlug](seed, difficulty)
}
