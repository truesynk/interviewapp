/**
 * Deterministic 32-bit seeded PRNG (mulberry32).
 * Uses integer arithmetic only for cross-runtime repeatability.
 */
export interface SeededPrng {
  nextUint32(): number
  int(min: number, max: number): number
  pick<T>(items: readonly T[]): T
  shuffle<T>(items: readonly T[]): T[]
}

export function createPrng(seed: number): SeededPrng {
  let state = (seed >>> 0) || 1

  function nextUint32(): number {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return (t ^ (t >>> 14)) >>> 0
  }

  function int(min: number, max: number): number {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new RangeError(`Invalid integer range [${min}, ${max}]`)
    }
    const span = max - min + 1
    return min + (nextUint32() % span)
  }

  function pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new RangeError('Cannot pick from an empty array')
    }
    return items[int(0, items.length - 1)]
  }

  function shuffle<T>(items: readonly T[]): T[] {
    const out = [...items]
    for (let i = out.length - 1; i > 0; i--) {
      const j = int(0, i)
      const temp = out[i]
      out[i] = out[j]
      out[j] = temp
    }
    return out
  }

  return { nextUint32, int, pick, shuffle }
}
