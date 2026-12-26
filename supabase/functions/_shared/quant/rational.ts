/**
 * Exact rational number arithmetic backed exclusively by BigInt integers.
 * Never uses IEEE-754 floating-point math.
 */
export interface Rational {
  readonly num: bigint
  readonly den: bigint
}

export function absBigInt(value: bigint): bigint {
  return value < 0n ? -value : value
}

export function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = absBigInt(a)
  let y = absBigInt(b)
  while (y !== 0n) {
    const rem = x % y
    x = y
    y = rem
  }
  return x
}

export function lcmBigInt(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 0n
  return absBigInt(a / gcdBigInt(a, b) * b)
}

function toBigIntStrict(value: bigint | number): bigint {
  if (typeof value === 'bigint') return value
  if (!Number.isInteger(value) || !Number.isSafeInteger(value)) {
    throw new RangeError(`Expected a safe integer, received ${String(value)}`)
  }
  return BigInt(value)
}

export function rat(
  num: bigint | number,
  den: bigint | number = 1n,
): Rational {
  const n = toBigIntStrict(num)
  const d = toBigIntStrict(den)
  if (d === 0n) {
    throw new RangeError('Division by zero in rational number')
  }
  if (n === 0n) return { num: 0n, den: 1n }
  const sign = d < 0n ? -1n : 1n
  const g = gcdBigInt(n, d)
  return {
    num: (sign * n) / g,
    den: (sign * d) / g,
  }
}

export function ratAdd(a: Rational, b: Rational): Rational {
  return rat(a.num * b.den + b.num * a.den, a.den * b.den)
}

export function ratSub(a: Rational, b: Rational): Rational {
  return rat(a.num * b.den - b.num * a.den, a.den * b.den)
}

export function ratMul(a: Rational, b: Rational): Rational {
  return rat(a.num * b.num, a.den * b.den)
}

export function ratDiv(a: Rational, b: Rational): Rational {
  if (b.num === 0n) {
    throw new RangeError('Division by zero rational')
  }
  return rat(a.num * b.den, a.den * b.num)
}

export function ratPowInt(base: Rational, exp: number): Rational {
  if (!Number.isInteger(exp) || exp < 0) {
    throw new RangeError(`Exponent must be a non-negative integer, got ${exp}`)
  }
  let result = rat(1n, 1n)
  for (let i = 0; i < exp; i++) {
    result = ratMul(result, base)
  }
  return result
}

export function ratEquals(a: Rational, b: Rational): boolean {
  return a.num === b.num && a.den === b.den
}

export function ratIsInteger(a: Rational): boolean {
  return a.den === 1n
}

export function ratAbs(a: Rational): Rational {
  return { num: absBigInt(a.num), den: a.den }
}

/**
 * Formats a terminating rational as a decimal string using pure BigInt division.
 * Throws if the fraction does not terminate within maxDecimalPlaces.
 */
export function ratToExactDecimal(
  value: Rational,
  maxDecimalPlaces = 2,
): string {
  const negative = value.num < 0n
  const absNum = absBigInt(value.num)
  const intPart = absNum / value.den
  let rem = absNum % value.den

  if (rem === 0n) {
    return `${negative ? '-' : ''}${intPart.toString()}`
  }

  let digits = ''
  for (let i = 0; i < maxDecimalPlaces; i++) {
    rem *= 10n
    const digit = rem / value.den
    rem = rem % value.den
    digits += digit.toString()
    if (rem === 0n) break
  }

  if (rem !== 0n) {
    throw new RangeError(
      `Rational ${value.num.toString()}/${value.den.toString()} does not terminate in ${maxDecimalPlaces} decimal places`,
    )
  }

  const trimmed = digits.replace(/0+$/, '')
  return `${negative ? '-' : ''}${intPart.toString()}${trimmed ? `.${trimmed}` : ''}`
}

/**
 * Formats a BigInt non-negative integer using Indian digit grouping (e.g. 1,25,000).
 */
export function formatIndianInteger(value: bigint): string {
  const negative = value < 0n
  const raw = absBigInt(value).toString()
  if (raw.length <= 3) return `${negative ? '-' : ''}${raw}`
  const lastThree = raw.slice(-3)
  let rest = raw.slice(0, -3)
  const groups: string[] = []
  while (rest.length > 2) {
    groups.unshift(rest.slice(-2))
    rest = rest.slice(0, -2)
  }
  if (rest.length > 0) groups.unshift(rest)
  return `${negative ? '-' : ''}${groups.join(',')},${lastThree}`
}

export function intSqrtExact(n: bigint): bigint {
  if (n < 0n) throw new RangeError('Negative sqrt')
  if (n === 0n || n === 1n) return n
  let low = 1n
  let high = n
  while (low <= high) {
    const mid = (low + high) / 2n
    const sq = mid * mid
    if (sq === n) return mid
    if (sq < n) low = mid + 1n
    else high = mid - 1n
  }
  throw new RangeError(`Value ${n.toString()} is not a perfect square`)
}
