// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { generateQuantQuestion } from '../registry.ts'
import {
  gcdBigInt,
  rat,
  ratAdd,
  ratDiv,
  ratEquals,
  ratMul,
  ratSub,
  type Rational,
} from '../rational.ts'
import { DIFFICULTIES } from '../types.ts'

function fromCross(num: string | number, den: string | number): Rational {
  return rat(BigInt(num), BigInt(den))
}

describe('Independent second-method cross-checks (all 10 topics)', () => {
  it('percentages: reverse division, forward hike, and 100-unit simulation', () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const difficulty of DIFFICULTIES) {
        const q = generateQuantQuestion('percentages', difficulty, seed)
        const c = q.crossCheck
        if (c.variant === 'easy_inc') {
          const base = Number(c.base)
          const p = Number(c.p)
          const independent = rat(base * (100 + p), 100)
          expect(ratEquals(independent, fromCross(c.expectedNum, c.expectedDen))).toBe(true)
        } else if (c.variant === 'medium_reverse') {
          const finalVal = fromCross(c.finalNum, c.finalDen)
          const p = Number(c.p)
          const recovered = ratDiv(finalVal, rat(100 + p, 100))
          expect(ratEquals(recovered, rat(Number(c.original)))).toBe(true)
        } else {
          // Simulate starting with 10,000 units and stepping month by month.
          const p1 = Number(c.p1)
          const p2 = Number(c.p2)
          const afterMonth1 = ratMul(rat(10_000), rat(100 + p1, 100))
          const afterMonth2 = ratMul(afterMonth1, rat(100 - p2, 100))
          const simulatedPct = ratDiv(ratSub(afterMonth2, rat(10_000)), rat(100))
          expect(ratEquals(simulatedPct, fromCross(c.expectedNum, c.expectedDen))).toBe(true)
        }
      }
    }
  })

  it('profit-and-loss: CP + profit = SP, reverse CP check, and total CP vs total SP', () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const difficulty of DIFFICULTIES) {
        const q = generateQuantQuestion('profit-and-loss', difficulty, seed)
        const c = q.crossCheck
        if (c.variant === 'easy_sp') {
          const cp = BigInt(c.cp)
          const p = BigInt(c.p)
          const sp = ratAdd(rat(cp), rat(cp * p, 100n))
          expect(ratEquals(sp, fromCross(c.spNum, c.spDen))).toBe(true)
        } else if (c.variant === 'medium_cp') {
          const sp = fromCross(c.spNum, c.spDen)
          const p = BigInt(c.p)
          const cp = ratDiv(ratMul(sp, rat(100)), rat(100n + p))
          expect(ratEquals(cp, rat(BigInt(c.cp)))).toBe(true)
        } else {
          const sp = rat(BigInt(c.sp))
          const cp1 = fromCross(c.cp1Num, c.cp1Den)
          const cp2 = fromCross(c.cp2Num, c.cp2Den)
          const totalCp = ratAdd(cp1, cp2)
          const totalSp = ratMul(sp, rat(2))
          const actualLossPct = ratMul(ratDiv(ratSub(totalCp, totalSp), totalCp), rat(100))
          expect(ratEquals(actualLossPct, fromCross(c.lossPctNum, c.lossPctDen))).toBe(true)
        }
      }
    }
  })

  it('discount: sequential price factor loop and ₹100 cost-price simulation', () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const difficulty of DIFFICULTIES) {
        const q = generateQuantQuestion('discount', difficulty, seed)
        const c = q.crossCheck
        if (c.variant === 'easy_sp') {
          const expected = ratMul(rat(BigInt(c.mp)), rat(100 - Number(c.d), 100))
          expect(ratEquals(expected, fromCross(c.spNum, c.spDen))).toBe(true)
        } else if (c.variant === 'medium_successive') {
          let price = rat(100)
          price = ratMul(price, rat(100 - Number(c.d1), 100))
          price = ratMul(price, rat(100 - Number(c.d2), 100))
          const equiv = ratSub(rat(100), price)
          expect(ratEquals(equiv, fromCross(c.equivNum, c.equivDen))).toBe(true)
        } else {
          const mp = ratMul(rat(100), rat(100 + Number(c.m), 100))
          const sp = ratMul(mp, rat(100 - Number(c.d), 100))
          const net = ratSub(sp, rat(100))
          expect(ratEquals(net, fromCross(c.netNum, c.netDen))).toBe(true)
        }
      }
    }
  })

  it('simple-interest: year-by-year loop and growth-rate reconstruction', () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const difficulty of DIFFICULTIES) {
        const q = generateQuantQuestion('simple-interest', difficulty, seed)
        const c = q.crossCheck
        if (c.variant === 'easy_si' || c.variant === 'medium_principal') {
          const p = rat(BigInt(c.p))
          const yearly = ratMul(p, rat(Number(c.r), 100))
          let totalInterest = rat(0)
          for (let year = 0; year < Number(c.t); year++) {
            totalInterest = ratAdd(totalInterest, yearly)
          }
          if (c.variant === 'easy_si') {
            expect(ratEquals(totalInterest, fromCross(c.siNum, c.siDen))).toBe(true)
            let balance = p
            for (let year = 0; year < Number(c.t); year++) {
              balance = ratAdd(balance, ratMul(balance, rat(Number(c.r), 100)))
            }
            const loopCi = ratSub(balance, p)
            expect(ratEquals(loopCi, fromCross(c.ciTrapNum, c.ciTrapDen))).toBe(true)
          } else {
            expect(ratEquals(ratAdd(p, totalInterest), fromCross(c.amountNum, c.amountDen))).toBe(true)
          }
        } else {
          const k1 = Number(c.k1)
          const k2 = Number(c.k2)
          const t1 = Number(c.t1)
          // Rate per year as fraction of principal: (k1 - 1) / t1.
          const annualRate = rat(k1 - 1, t1)
          const t2 = fromCross(c.expectedNum, c.expectedDen)
          const finalMultiple = ratAdd(rat(1), ratMul(annualRate, t2))
          expect(ratEquals(finalMultiple, rat(k2))).toBe(true)
        }
      }
    }
  })

  it('compound-interest: period-by-period loop matches closed-form formula', () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const difficulty of DIFFICULTIES) {
        const q = generateQuantQuestion('compound-interest', difficulty, seed)
        const c = q.crossCheck
        const p = rat(BigInt(c.p))
        const rate = rat(Number(c.r), 100)
        const periods = Number(c.periods)

        let balance = p
        for (let i = 0; i < periods; i++) {
          balance = ratAdd(balance, ratMul(balance, rate))
        }
        const loopCi = ratSub(balance, p)
        expect(ratEquals(loopCi, fromCross(c.ciNum, c.ciDen))).toBe(true)
      }
    }
  })

  it('ratio-and-proportion: sum & cross-multiplication checks', () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const difficulty of DIFFICULTIES) {
        const q = generateQuantQuestion('ratio-and-proportion', difficulty, seed)
        const c = q.crossCheck
        if (c.variant === 'easy_split') {
          const larger = BigInt(c.larger)
          const smaller = BigInt(c.smaller)
          expect(larger + smaller).toBe(BigInt(c.total))
          expect(larger * BigInt(c.b)).toBe(smaller * BigInt(c.a))
        } else if (c.variant === 'medium_chain') {
          const a = BigInt(c.a)
          const b = BigInt(c.b)
          const cc = BigInt(c.c)
          const d = BigInt(c.d)
          const redA = BigInt(c.redA)
          const redC = BigInt(c.redC)
          expect(gcdBigInt(redA, redC)).toBe(1n)
          expect(ratEquals(ratMul(rat(a, b), rat(cc, d)), rat(redA, redC))).toBe(true)
        } else {
          const x = BigInt(c.x)
          const y = BigInt(c.y)
          const k = BigInt(c.k)
          expect(x * BigInt(c.b)).toBe(y * BigInt(c.a))
          expect((x + k) * BigInt(c.d)).toBe((y + k) * BigInt(c.c))
        }
      }
    }
  })

  it('averages: reconstructed sum divided by count', () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const difficulty of DIFFICULTIES) {
        const q = generateQuantQuestion('averages', difficulty, seed)
        const c = q.crossCheck
        if (c.variant === 'easy_missing') {
          const sum =
            Number(c.n1) + Number(c.n2) + Number(c.n3) + Number(c.n4) + Number(c.missing)
          expect(sum / 5).toBe(Number(c.totalAvg))
        } else if (c.variant === 'medium_join') {
          const n = Number(c.n)
          const oldSum = n * Number(c.oldAvg)
          const newSum = oldSum + Number(c.newcomer)
          expect(newSum / (n + 1)).toBe(Number(c.oldAvg) + Number(c.inc))
        } else {
          const n = Number(c.n)
          const correctedSum = n * Number(c.recordedAvg) - Number(c.wrong) + Number(c.actual)
          expect(correctedSum / n).toBe(Number(c.correctAvg))
        }
      }
    }
  })

  it('time-and-work: exact fractional work completed equals 1 full job', () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const difficulty of DIFFICULTIES) {
        const q = generateQuantQuestion('time-and-work', difficulty, seed)
        const c = q.crossCheck
        if (c.variant === 'easy_together' || c.variant === 'medium_alone') {
          const work = ratAdd(
            rat(Number(c.together), Number(c.a)),
            rat(Number(c.together), Number(c.b)),
          )
          expect(ratEquals(work, rat(1))).toBe(true)
        } else {
          const netWork = ratSub(
            rat(Number(c.net), Number(c.fill)),
            rat(Number(c.net), Number(c.drain)),
          )
          expect(ratEquals(netWork, rat(1))).toBe(true)
        }
      }
    }
  })

  it('speed-time-distance: unit identity, totalDistance/totalTime, and meeting positions', () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const difficulty of DIFFICULTIES) {
        const q = generateQuantQuestion('speed-time-distance', difficulty, seed)
        const c = q.crossCheck
        if (c.variant === 'easy_convert') {
          // 1 km/h = 1000 m / 3600 s.
          expect(BigInt(c.speedMs) * 3600n).toBe(BigInt(c.speedKmh) * 1000n)
        } else if (c.variant === 'medium_harmonic') {
          const s1 = rat(Number(c.s1))
          const s2 = rat(Number(c.s2))
          const leg = ratMul(s1, s2)
          const totalDist = ratMul(leg, rat(2))
          const totalTime = ratAdd(ratDiv(leg, s1), ratDiv(leg, s2))
          expect(ratEquals(ratDiv(totalDist, totalTime), rat(Number(c.avgSpeed)))).toBe(true)
        } else {
          const tB = Number(c.tAfterB)
          const headStart = Number(c.headStartHours ?? 1)
          const dA = Number(c.s1) * (headStart + tB)
          const dB = Number(c.s2) * tB
          expect(dA + dB).toBe(Number(c.dist))
        }
      }
    }
  })

  it('hcf-and-lcm: Euclidean gcd, divisibility, and HCF × LCM = a × b', () => {
    function euclidGcd(x: number, y: number): number {
      let a = Math.abs(x)
      let b = Math.abs(y)
      while (b !== 0) {
        const r = a % b
        a = b
        b = r
      }
      return a
    }

    for (let seed = 1; seed <= 25; seed++) {
      for (const difficulty of DIFFICULTIES) {
        const q = generateQuantQuestion('hcf-and-lcm', difficulty, seed)
        const c = q.crossCheck
        if (c.variant === 'easy_hcf') {
          expect(euclidGcd(Number(c.a), Number(c.b))).toBe(Number(c.expected))
        } else if (c.variant === 'easy_lcm') {
          const a = Number(c.a)
          const b = Number(c.b)
          expect((a * b) / euclidGcd(a, b)).toBe(Number(c.expected))
        } else if (c.variant === 'medium_relation') {
          const g = Number(c.g)
          const l = Number(c.l)
          const a = Number(c.a)
          const b = Number(c.b)
          expect(g * l).toBe(a * b)
          expect(euclidGcd(a, b)).toBe(g)
        } else {
          const a = Number(c.a)
          const b = Number(c.b)
          const cc = Number(c.c)
          const expected = Number(c.expected)
          // Verify divisibility and minimality directly by scanning smaller multiples of a.
          expect(expected % a).toBe(0)
          expect(expected % b).toBe(0)
          expect(expected % cc).toBe(0)
          for (let m = a; m < expected; m += a) {
            expect(m % b === 0 && m % cc === 0).toBe(false)
          }
        }
      }
    }
  })
})
