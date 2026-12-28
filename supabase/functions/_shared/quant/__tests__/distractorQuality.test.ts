// @vitest-environment node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { countDecimalPlaces, makeDroppedCarrySlip } from '../distractors.ts'
import { generateQuantQuestion } from '../registry.ts'
import {
  MIN_SANITY_PASSING_DISTRACTORS,
  countPassingDistractors,
  evaluateDistractorSanity,
  extractOptionNumber,
  isBelievableCalculationSlip,
} from '../sanity.ts'
import { rat, ratAdd, ratSub } from '../rational.ts'
import { buildStoredQuestionBundle } from '../sanitize.ts'
import {
  EASY_WORK_PAIRS,
  MEDIUM_WORK_PAIRS,
  PIPE_LEAK_PAIRS,
} from '../topics/timeAndWork.ts'
import {
  DIFFICULTIES,
  MISTAKE_TYPES,
  QUANT_TOPIC_SLUGS,
  SLIP_KINDS,
} from '../types.ts'

describe('Task 3a-fix distractor quality, uniformity, decimal consistency, and sanity bounds', () => {
  it('Item 1: shuffles the correct option position uniformly (20%–30% per slot) over 2,000 seeds per topic and difficulty', () => {
    const TOTAL_SEEDS = 2000

    for (const topicSlug of QUANT_TOPIC_SLUGS) {
      for (const difficulty of DIFFICULTIES) {
        const counts = { a: 0, b: 0, c: 0, d: 0 }
        for (let seed = 1; seed <= TOTAL_SEEDS; seed++) {
          const internal = generateQuantQuestion(topicSlug, difficulty, seed)
          const bundle = buildStoredQuestionBundle(internal)
          counts[bundle.correctOptionId]++
        }

        for (const slot of ['a', 'b', 'c', 'd'] as const) {
          const pct = (counts[slot] / TOTAL_SEEDS) * 100
          expect(
            pct,
            `${topicSlug}/${difficulty} slot "${slot}" was ${pct.toFixed(2)}% (expected 20%–30%)`,
          ).toBeGreaterThanOrEqual(20)
          expect(
            pct,
            `${topicSlug}/${difficulty} slot "${slot}" was ${pct.toFixed(2)}% (expected 20%–30%)`,
          ).toBeLessThanOrEqual(30)
        }
      }
    }
  }, 30_000)

  it('Items 2, 3, 4, 5, 6, 7, 8, 9: enforces distinct tags/values, matching decimal places, no "off by N", no half-percentage traps, and >= 2/3 sanity-passing wrong options', () => {
    for (const topicSlug of QUANT_TOPIC_SLUGS) {
      for (const difficulty of DIFFICULTIES) {
        for (let i = 1; i <= 200; i++) {
          const seed = i * 733 + 11
          const internal = generateQuantQuestion(topicSlug, difficulty, seed)
          const bundle = buildStoredQuestionBundle(internal)

          // Item 6: Exact same decimal places across all 4 options.
          const dps = new Set(bundle.options.map((opt) => countDecimalPlaces(opt.text)))
          expect(
            dps.size,
            `${topicSlug}/${difficulty} seed=${seed} decimal mismatch: ${bundle.options.map((o) => o.text).join(', ')}`,
          ).toBe(1)

          // Item 3 & 3a-fix3 Rule 4: Distinct option texts (no collapsing) and valid rubric tags.
          // A question may truthfully emit the same mistake tag twice rather than faking a tag.
          const wrongTags = internal.distractors.map((d) => d.mistakeType)
          expect(wrongTags).toHaveLength(3)
          for (const tag of wrongTags) {
            expect(MISTAKE_TYPES).toContain(tag)
          }
          expect(
            new Set(bundle.options.map((o) => o.text.trim().toLowerCase())).size,
          ).toBe(4)

          // 3a-fix3 Rules 1–3: Every calculation_slip must carry a shared slipKind and pass believability & sanity.
          for (const d of internal.distractors) {
            if (d.mistakeType === 'calculation_slip') {
              expect(
                Boolean(d.slipKind && SLIP_KINDS.includes(d.slipKind)),
                `${topicSlug}/${difficulty} seed=${seed} emitted calculation_slip without slipKind: "${d.text}"`,
              ).toBe(true)
              const slipCheck = isBelievableCalculationSlip(internal, d.text)
              expect(
                slipCheck.ok,
                `${topicSlug}/${difficulty} seed=${seed} slip "${d.text}" invalid: ${slipCheck.reason}`,
              ).toBe(true)
            }
          }

          // Item 3 & 7 & 9: Zero "off by N" rationales, zero "markup" in discount, zero "half the %" traps.
          for (const d of internal.distractors) {
            expect(d.rationale).not.toMatch(/\boff by\b/i)
            expect(d.rationale).not.toMatch(/half (?:the |of (?:the )?)(?:stated )?(?:percentage|profit|discount|increase)/i)
            if (topicSlug === 'discount') {
              expect(d.text).not.toMatch(/markup/i)
              expect(d.text).not.toMatch(/^0%\s*(profit|loss)/i)
            }
          }

          // Item 2: simple-interest easy trap must be true t-year CI (> SI), never capped at 2.
          if (topicSlug === 'simple-interest' && difficulty === 'easy') {
            const trap = internal.distractors.find((d) => d.mistakeType === 'trap')
            if (trap) {
              const ciVal = Number(trap.text.replace(/[₹,]/g, ''))
              const siVal = Number(internal.correctText.replace(/[₹,]/g, ''))
              expect(ciVal).toBeGreaterThan(siVal)
            }
          }

          // Item 8: Per-topic sanity bounds require at least 2 of 3 wrong options to pass.
          const passingCount = countPassingDistractors(internal)
          expect(
            passingCount,
            `${topicSlug}/${difficulty} seed=${seed} only ${passingCount}/3 passed sanity: ${internal.distractors.map((d) => d.text).join(', ')}`,
          ).toBeGreaterThanOrEqual(MIN_SANITY_PASSING_DISTRACTORS)
        }
      }
    }
  })

  it('Item 3 & 3a-fix3: simple-interest hard (k1=2, k2=4) uses 4 × T1 as trap without duplicate values or 60-year fallback', () => {
    let checkedCollapseCases = 0
    let sawTrap4x = false
    let checkedK3K9T12 = false
    for (let seed = 1; seed <= 500; seed++) {
      const q = generateQuantQuestion('simple-interest', 'hard', seed)
      expect(new Set(q.distractors.map((d) => d.text)).size).toBe(3)

      const k1 = Number(q.crossCheck.k1)
      const k2 = Number(q.crossCheck.k2)
      const t1 = Number(q.crossCheck.t1)

      if (k1 === 2 && k2 === 4) {
        checkedCollapseCases++
        expect(q.correctText).toBe(`${3 * t1} years`)
        const trap = q.distractors.find((d) => d.mistakeType === 'trap')
        if (trap) {
          expect(trap.text).toBe(`${4 * t1} years`)
          sawTrap4x = true
        }
      }

      if (k1 === 3 && k2 === 9 && t1 === 12) {
        checkedK3K9T12 = true
        expect(q.correctText).toBe('48 years')
        expect(q.distractors.some((d) => d.text === '60 years')).toBe(false)
      }
    }
    expect(checkedCollapseCases).toBeGreaterThan(0)
    expect(sawTrap4x).toBe(true)
    expect(checkedK3K9T12).toBe(true)
  })

  it('Task 3a-fix3 (source guard): topic generator files must never declare calculation_slip outside shared slip helpers', () => {
    const currentDir = path.dirname(fileURLToPath(import.meta.url))
    const topicsDir = path.resolve(currentDir, '../topics')
    const topicFiles = fs
      .readdirSync(topicsDir)
      .filter((name) => name.endsWith('.ts'))
    expect(topicFiles.length).toBe(10)

    for (const fileName of topicFiles) {
      const source = fs.readFileSync(path.join(topicsDir, fileName), 'utf8')
      expect(
        source,
        `${fileName} contains a direct calculation_slip literal outside shared helpers`,
      ).not.toMatch(/['"]calculation_slip['"]/)
    }
  })

  it('Item 4: discount hard produces exact non-markup labels for zero, positive, and negative net outcomes', () => {
    const variantsSeen = new Set<string>()
    for (let seed = 1; seed <= 200; seed++) {
      const q = generateQuantQuestion('discount', 'hard', seed)
      const net = Number(q.crossCheck.netNum)
      if (net === 0) {
        expect(q.correctText).toBe('No profit, no loss (0%)')
        variantsSeen.add('zero')
      } else if (net > 0) {
        expect(q.correctText).toMatch(/^\d+% profit$/)
        variantsSeen.add('positive')
      } else {
        expect(q.correctText).toMatch(/^\d+% loss$/)
        variantsSeen.add('negative')
      }
      for (const d of q.distractors) {
        expect(d.text).not.toMatch(/markup/i)
        expect(d.text).not.toMatch(/^0%\s*(profit|loss)/i)
      }
    }
    expect(variantsSeen.has('zero')).toBe(true)
    expect(variantsSeen.has('positive')).toBe(true)
    expect(variantsSeen.has('negative')).toBe(true)
  })

  it('Item 5: percentages medium includes subtracted-percentage-as-rupees mistake when applicable', () => {
    let seen = false
    for (let seed = 1; seed <= 100; seed++) {
      const q = generateQuantQuestion('percentages', 'medium', seed)
      const finalVal = Number(q.crossCheck.finalNum)
      const p = Number(q.crossCheck.p)
      const subOption = q.distractors.find(
        (d) => Number(d.text.replace(/[₹,]/g, '')) === finalVal - p,
      )
      if (subOption) {
        expect(subOption.mistakeType).toBe('wrong_formula')
        seen = true
        break
      }
    }
    expect(seen).toBe(true)
  })

  it('Item 8 (known-bad verification): sanity checker explicitly rejects physically or logically absurd options', () => {
    // 1. Speed-time-distance easy: 259.2 m/s truck speed and negative/excessive m/s.
    const stdEasy = generateQuantQuestion('speed-time-distance', 'easy', 1)
    expect(evaluateDistractorSanity(stdEasy, '259.2 m/s').ok).toBe(false)
    expect(evaluateDistractorSanity(stdEasy, '0 m/s').ok).toBe(false)
    expect(evaluateDistractorSanity(stdEasy, '85 m/s').ok).toBe(false)

    // 2. Time-and-work hard: drain fill time faster than or equal to inlet alone.
    const workHard = generateQuantQuestion('time-and-work', 'hard', 1)
    const inletHours = Number(workHard.crossCheck.fill)
    expect(evaluateDistractorSanity(workHard, `${inletHours / 2} hr`).ok).toBe(false)
    expect(evaluateDistractorSanity(workHard, `${inletHours} hr`).ok).toBe(false)

    // 3. Time-and-work easy: working together equal to or slower than fastest worker.
    const workEasy = generateQuantQuestion('time-and-work', 'easy', 1)
    const fastestDays = Math.min(Number(workEasy.crossCheck.a), Number(workEasy.crossCheck.b))
    expect(evaluateDistractorSanity(workEasy, `${fastestDays} days`).ok).toBe(false)
    expect(evaluateDistractorSanity(workEasy, `${fastestDays + 10} days`).ok).toBe(false)

    // 4. Averages medium: rising average with newcomer younger than oldAvg or non-human age.
    const avgMed = generateQuantQuestion('averages', 'medium', 1)
    const oldAvg = Number(avgMed.crossCheck.oldAvg)
    expect(evaluateDistractorSanity(avgMed, `${oldAvg - 5} years`).ok).toBe(false)
    expect(evaluateDistractorSanity(avgMed, `${oldAvg} years`).ok).toBe(false)
    expect(evaluateDistractorSanity(avgMed, '135 years').ok).toBe(false)

    // 5. Averages hard: corrected quiz score average above 100 or below recordedAvg.
    const avgHard = generateQuantQuestion('averages', 'hard', 1)
    const recordedAvg = Number(avgHard.crossCheck.recordedAvg)
    expect(evaluateDistractorSanity(avgHard, '102').ok).toBe(false)
    expect(evaluateDistractorSanity(avgHard, `${recordedAvg - 2}`).ok).toBe(false)

    // 6. Percentages easy/medium wrong direction & discount hard invalid labels.
    const pctEasy = generateQuantQuestion('percentages', 'easy', 1)
    expect(evaluateDistractorSanity(pctEasy, `₹${Number(pctEasy.crossCheck.base) - 50}`).ok).toBe(false)

    const discHard = generateQuantQuestion('discount', 'hard', 1)
    expect(evaluateDistractorSanity(discHard, '4% markup').ok).toBe(false)
    expect(evaluateDistractorSanity(discHard, '0% profit').ok).toBe(false)
  })

  it('Task 3a-fix2 Item 1 (variety): produces at least 25 distinct stems across 500 seeds for every topic and difficulty', () => {
    for (const topicSlug of QUANT_TOPIC_SLUGS) {
      for (const difficulty of DIFFICULTIES) {
        const stems = new Set<string>()
        for (let seed = 1; seed <= 500; seed++) {
          stems.add(generateQuantQuestion(topicSlug, difficulty, seed).stem)
        }
        expect(
          stems.size,
          `${topicSlug}/${difficulty} only produced ${stems.size} distinct stems over 500 seeds (expected >= 25)`,
        ).toBeGreaterThanOrEqual(25)
      }
    }
  }, 30_000)

  it('Task 3a-fix2 Item 2 & Item 5: speed-time-distance medium always includes (s1+s2)/2 trap, and easy has no minutes-to-seconds rationale', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const med = generateQuantQuestion('speed-time-distance', 'medium', seed)
      const s1 = Number(med.crossCheck.s1)
      const s2 = Number(med.crossCheck.s2)
      const trap = med.distractors.find((d) => d.mistakeType === 'trap')
      expect(trap?.text).toBe(`${(s1 + s2) / 2} km/h`)

      const easy = generateQuantQuestion('speed-time-distance', 'easy', seed)
      for (const d of easy.distractors) {
        expect(d.rationale).not.toMatch(/minutes to seconds/i)
      }
    }
  })

  it('Task 3a-fix2 Item 4: every time-and-work pair yields an exact whole-number combined time (and excludes non-integer [24, 36])', () => {
    for (const [a, b] of EASY_WORK_PAIRS) {
      expect([a, b]).not.toEqual([24, 36])
      expect((a * b) % (a + b)).toBe(0)
    }
    for (const [a, b] of MEDIUM_WORK_PAIRS) {
      expect((a * b) % (a + b)).toBe(0)
    }
    for (const [fill, drain] of PIPE_LEAK_PAIRS) {
      expect((fill * drain) % (drain - fill)).toBe(0)
      expect((fill * drain) % (fill + drain)).toBe(0)
    }
  })

  it('Task 3a-fix2 Item 6: hcf-and-lcm easy HCF non-highest common factor distractors genuinely divide both inputs', () => {
    let checkedHcf = 0
    for (let seed = 1; seed <= 200; seed++) {
      const q = generateQuantQuestion('hcf-and-lcm', 'easy', seed)
      if (q.crossCheck.variant === 'easy_hcf') {
        checkedHcf++
        const a = Number(q.crossCheck.a)
        const b = Number(q.crossCheck.b)
        const expected = Number(q.crossCheck.expected)
        for (const d of q.distractors) {
          if (d.mistakeType === 'wrong_formula' || d.mistakeType === 'calculation_slip') {
            const val = Number(d.text.replace(/,/g, ''))
            expect(val).toBeGreaterThan(1)
            expect(val).toBeLessThan(expected)
            expect(a % val).toBe(0)
            expect(b % val).toBe(0)
          }
        }
      }
    }
    expect(checkedHcf).toBeGreaterThan(20)
  })

  it('Task 3a-fix4 Item 1: every distinct rationale template per topic maps to exactly one mistake tag over 2,000 seeds across all difficulties', () => {
    const normalizeTemplate = (text: string): string =>
      text
        .toLowerCase()
        .replace(/₹[\d,]+(?:\.\d+)?/g, '<amt>')
        .replace(/\(\d+\s*→\s*\d+\)/g, '(<swap>)')
        .replace(/swapped digits [1-9] and [1-9] in \d+ → \d+/g, 'swapped digits <d> and <d> in <n> → <n>')
        .replace(/\(\d+\s*[+-]\s*\d+\s*=\s*\d+\)/g, '(<n> <op> <n> = <n>)')
        .replace(/\b\d+(?:\.\d+)?(?=%)/g, '<pct>')
        .replace(/\d+(?:\.\d+)?/g, '<n>')
        .replace(/\b(aarav|bhavna|kiran|meera|rohan|sana|dev|nisha|priya|vikram|ananya|kabir|neha|arjun|tara)\b/g, '<name>')

    for (const topicSlug of QUANT_TOPIC_SLUGS) {
      const templateTags = new Map<string, Set<string>>()
      const examples = new Map<string, string[]>()

      for (const difficulty of DIFFICULTIES) {
        for (let seed = 1; seed <= 2000; seed++) {
          const q = generateQuantQuestion(topicSlug, difficulty, seed)
          for (const d of q.distractors) {
            const key = normalizeTemplate(d.rationale)
            if (!templateTags.has(key)) {
              templateTags.set(key, new Set())
              examples.set(key, [])
            }
            templateTags.get(key)!.add(d.mistakeType)
            const ex = examples.get(key)!
            if (ex.length < 4 && !ex.includes(`${d.mistakeType}: ${d.rationale}`)) {
              ex.push(`${d.mistakeType}: ${d.rationale}`)
            }
          }
        }
      }

      for (const [template, tags] of templateTags) {
        expect(
          tags.size,
          `${topicSlug} template "${template}" mapped to multiple tags [${[...tags].join(', ')}]: ${(examples.get(template) ?? []).join(' | ')}`,
        ).toBe(1)
      }
    }
  }, 30_000)

  it('Task 3a-fix4 Item 2: recomputes every calculation_slip option strictly from its rationale inputs and rejects 25 × 36 as dropped_carry', () => {
    // Multi-digit factor 25 must never be emitted as a single-column dropped_carry slip.
    expect(
      makeDroppedCarrySlip({
        factor: 25,
        operand: 36,
        offset: 3600n,
        correctValue: 4500n,
        format: (v) => `₹${v.num.toString()}`,
      }),
    ).toBeNull()

    // Explicit regression check for profit-and-loss easy seed=8623 (CP ₹3,600, p=25%, SP ₹4,500).
    const pnl8623 = generateQuantQuestion('profit-and-loss', 'easy', 8623)
    expect(pnl8623.correctText).toBe('₹4,500')
    expect(pnl8623.distractors.some((d) => d.text === '₹4,350')).toBe(false)
    const pnlSlip = pnl8623.distractors.find((d) => d.mistakeType === 'calculation_slip')
    if (pnlSlip) {
      expect(pnlSlip.slipKind).toBe('place_value')
      expect(pnlSlip.text).toBe('₹3,690')
    }

    const scaleByCol = new Map<string, number>([
      ['tens', 1],
      ['hundreds', 10],
      ['thousands', 100],
    ])
    const seenKinds = new Set<string>()

    for (const topicSlug of QUANT_TOPIC_SLUGS) {
      for (const difficulty of DIFFICULTIES) {
        for (let seed = 1; seed <= 200; seed++) {
          const q = generateQuantQuestion(topicSlug, difficulty, seed)
          for (const d of q.distractors) {
            if (d.mistakeType !== 'calculation_slip') continue
            seenKinds.add(d.slipKind ?? 'none')

            if (d.slipKind === 'digit_swap') {
              const m = d.rationale.match(
                /swapped digits ([1-9]) and ([1-9]) in (\d+) → (\d+)(?: \((\d+) ([+-]) (\d+) = (\d+)\))?\./,
              )
              expect(m, `Bad digit_swap rationale: "${d.rationale}"`).not.toBeNull()
              const [, d1, d2, fromStr, toStr, offsetStr, opStr, rhsStr, resStr] = m!
              expect(d1).not.toBe(d2)
              let validSwap = false
              for (let i = 0; i < fromStr.length - 1; i++) {
                if (fromStr[i] === d1 && fromStr[i + 1] === d2) {
                  const candidate = `${fromStr.slice(0, i)}${d2}${d1}${fromStr.slice(i + 2)}`
                  if (candidate === toStr) {
                    validSwap = true
                    break
                  }
                }
              }
              expect(validSwap, `Digits ${d1}/${d2} do not transform ${fromStr} → ${toStr}`).toBe(true)
              const optNum = extractOptionNumber(d.text)
              if (offsetStr && opStr && rhsStr && resStr) {
                expect(rhsStr).toBe(toStr)
                const computed =
                  opStr === '+'
                    ? BigInt(offsetStr) + BigInt(rhsStr)
                    : BigInt(offsetStr) - BigInt(rhsStr)
                expect(computed).toBe(BigInt(resStr))
                expect(optNum).toBe(Number(computed))
              } else {
                expect(optNum).toBe(Number(toStr))
              }
            } else if (d.slipKind === 'dropped_carry') {
              const m = d.rationale.match(
                /Dropped carry (\d+) in the (tens|hundreds|thousands) column of (\d+) × (\d+) \((\d+) × (\d+) = (\d+) → (\d+)\), giving (\d+)(?: \((\d+) \+ (\d+) = (\d+)\))?\./,
              )
              expect(m, `Bad dropped_carry rationale: "${d.rationale}"`).not.toBeNull()
              const [
                ,
                carryStr,
                colName,
                factorStr,
                scaledOpStr,
                fCheckStr,
                onesStr,
                prodOnesStr,
                keptStr,
                droppedScaledStr,
                offsetStr,
                rhsStr,
                resStr,
              ] = m!
              const factor = Number(factorStr)
              const scale = scaleByCol.get(colName)!
              expect(factor).toBeGreaterThanOrEqual(2)
              expect(factor).toBeLessThanOrEqual(9)
              expect(Number(fCheckStr)).toBe(factor)
              const scaledOp = Number(scaledOpStr)
              expect(scaledOp % scale).toBe(0)
              const operand = scaledOp / scale
              const ones = operand % 10
              expect(Number(onesStr)).toBe(ones)
              const prodOnes = factor * ones
              expect(prodOnes).toBeGreaterThanOrEqual(10)
              expect(Number(prodOnesStr)).toBe(prodOnes)
              expect(Number(carryStr)).toBe(Math.floor(prodOnes / 10))
              expect(Number(keptStr)).toBe(prodOnes % 10)
              const recomputedDropped =
                (factor * Math.floor(operand / 10) * 10 + (prodOnes % 10)) * scale
              expect(recomputedDropped).toBe(Number(droppedScaledStr))
              const optNum = extractOptionNumber(d.text)
              if (offsetStr && rhsStr && resStr) {
                expect(Number(rhsStr)).toBe(recomputedDropped)
                const total = BigInt(offsetStr) + BigInt(recomputedDropped)
                expect(total).toBe(BigInt(resStr))
                expect(optNum).toBe(Number(total))
              } else {
                expect(optNum).toBe(recomputedDropped)
              }
            } else if (d.slipKind === 'place_value') {
              const m = d.rationale.match(
                /Place-value shift \(factor 0\.1× on [^)]+\): used (\d+) instead of (\d+) \((\d+) ([+-]) (\d+) = (\d+)\)\./,
              )
              expect(m, `Bad place_value rationale: "${d.rationale}"`).not.toBeNull()
              const [, shiftedStr, termStr, baseStr, opStr, rhsStr, resStr] = m!
              const term = BigInt(termStr)
              expect(term % 10n).toBe(0n)
              expect(term / 10n).toBe(BigInt(shiftedStr))
              expect(rhsStr).toBe(shiftedStr)
              const computed =
                opStr === '+'
                  ? BigInt(baseStr) + BigInt(rhsStr)
                  : BigInt(baseStr) - BigInt(rhsStr)
              expect(computed).toBe(BigInt(resStr))
              expect(extractOptionNumber(d.text)).toBe(Number(computed))
            } else if (d.slipKind === 'wrong_last_step') {
              const borrowMatch = d.rationale.match(
                /Wrong last step \(missed borrow\): in (\d+) - (\d+), kept unborrowed tens \(\+10\) giving (\d+)\./,
              )
              if (borrowMatch) {
                const [, minStr, subStr, resStr] = borrowMatch
                const minuend = BigInt(minStr)
                const subtrahend = BigInt(subStr)
                expect(minuend % 10n).toBeLessThan(subtrahend % 10n)
                const computed = minuend - subtrahend + 10n
                expect(computed).toBe(BigInt(resStr))
                expect(extractOptionNumber(d.text)).toBe(Number(computed))
              } else {
                const stepMatch = d.rationale.match(
                  /Wrong last step: added \+\((\d+)×(\d+)\/100\) in (\d+) ([+-]) (\d+) \+ \(\d+×\d+\/100\) = (.+) instead of subtracting\./,
                )
                expect(stepMatch, `Bad wrong_last_step rationale: "${d.rationale}"`).not.toBeNull()
                const [, mulAStr, mulBStr, aStr, opStr, bStr, shownText] = stepMatch!
                expect(shownText).toBe(d.text)
                const linear =
                  opStr === '+'
                    ? rat(Number(aStr) + Number(bStr))
                    : ratSub(rat(Number(aStr)), rat(Number(bStr)))
                const recomputed = ratAdd(linear, rat(Number(mulAStr) * Number(mulBStr), 100))
                const expectedVal = Number(recomputed.num) / Number(recomputed.den)
                const optionMag = extractOptionNumber(d.text)!
                const lower = d.text.toLowerCase()
                const signedOpt =
                  lower.includes('decrease') || lower.includes('loss') ? -Math.abs(optionMag) : optionMag
                expect(signedOpt).toBeCloseTo(expectedVal, 6)
              }
            }
          }
        }
      }
    }

    expect(seenKinds).toEqual(
      new Set(['digit_swap', 'dropped_carry', 'place_value', 'wrong_last_step']),
    )
  }, 30_000)
})
