// SQL `numeric` (and the form's decimal text) is exact; a `number` division is not. These
// helpers keep the TypeScript preview on the same integer answer as the database wherever a
// float would land on the wrong side of a boundary, e.g. `(245 + 5) / (20 + 5)` computing as
// 9.999… instead of 10. BigInt is used through calls, not literals, because the project
// compiles with `target: ES2017`.

/**
 * SQL `trim_scale` for `numeric` text: drop trailing fractional zeros and a bare decimal point.
 * A list read trims a stored dimension (`trim_scale(length)::text`) while the detail read returns
 * `length::text`, so both sides must trim before the shared formatter prints them.
 */
export function trimNumericText(value: string): string {
  if (!value.includes(".")) {
    return value;
  }
  const trimmed = value.replace(FRACTIONAL_ZEROS, "").replace(TRAILING_POINT, "");
  return trimmed === "-0" ? "0" : trimmed;
}

/** An exact decimal value as an integer numerator over a positive denominator. */
export interface ExactFraction {
  readonly denominator: bigint;
  readonly numerator: bigint;
}

const ZERO = BigInt(0);
const ONE = BigInt(1);
const TWO = BigInt(2);
const TEN = BigInt(10);
// Real form values stay far inside this; the bound stops an absurd exponent ("1e999999999")
// from building a gigantic integer. Past it the helpers return null and callers fall back.
const MAX_DECIMAL_SCALE = 4096;
const decimalLiteral = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;
const FRACTIONAL_ZEROS = /0+$/;
const TRAILING_POINT = /\.$/;

/**
 * Parse a decimal literal (or a finite JS number, via its shortest decimal text) exactly.
 * Returns `null` for anything a decimal cast in SQL would refuse, such as `""` or `"abc"`.
 */
export function toExactFraction(value: string | number | undefined): ExactFraction | null {
  const text = typeof value === "number" ? String(value) : (value ?? "").trim();
  const match = text.match(decimalLiteral);
  if (!match) {
    return null;
  }
  const [, sign, whole = "", fraction = "", leadingFraction = "", exponent = "0"] = match;
  const power = Number(exponent);
  if (!Number.isSafeInteger(power)) {
    return null;
  }
  const decimals = fraction || leadingFraction;
  const digits = BigInt(`${whole}${decimals}` || "0");
  const numerator = sign === "-" ? -digits : digits;
  const scale = decimals.length - power;
  if (Math.abs(scale) > MAX_DECIMAL_SCALE) {
    return null;
  }
  return scale >= 0
    ? { denominator: TEN ** BigInt(scale), numerator }
    : { denominator: ONE, numerator: numerator * TEN ** BigInt(-scale) };
}

/** An integer as an exact fraction. */
export function integerExact(value: number): ExactFraction {
  return { denominator: ONE, numerator: BigInt(value) };
}

/** `minuend + subtrahend`, exact. */
export function addExact(minuend: ExactFraction, subtrahend: ExactFraction): ExactFraction {
  return {
    denominator: minuend.denominator * subtrahend.denominator,
    numerator:
      minuend.numerator * subtrahend.denominator + subtrahend.numerator * minuend.denominator,
  };
}

/** `multiplicand × multiplier`, exact. */
export function multiplyExact(
  multiplicand: ExactFraction,
  multiplier: ExactFraction
): ExactFraction {
  return {
    denominator: multiplicand.denominator * multiplier.denominator,
    numerator: multiplicand.numerator * multiplier.numerator,
  };
}

/** `dividend ÷ divisor`, exact; `null` when the divisor is zero. */
export function divideExact(dividend: ExactFraction, divisor: ExactFraction): ExactFraction | null {
  if (divisor.numerator === ZERO) {
    return null;
  }
  const denominator = dividend.denominator * divisor.numerator;
  const numerator = dividend.numerator * divisor.denominator;
  return denominator < ZERO
    ? { denominator: -denominator, numerator: -numerator }
    : { denominator, numerator };
}

/** The greatest integer less than or equal to the exact value. */
export function floorExact(value: ExactFraction): number {
  const quotient = value.numerator / value.denominator;
  const remainder = value.numerator % value.denominator;
  const floored = remainder !== ZERO && value.numerator < ZERO ? quotient - ONE : quotient;
  return Number(floored);
}

/**
 * Round an exact value to `decimals` places, half away from zero — SQL `round(numeric, n)` and
 * the single rounding rule for money and areas. Never use `toFixed` for these: it rounds
 * 13.875 sq ft down to 13.87 where SQL stores 13.88.
 */
export function roundExact(value: ExactFraction, decimals = 2): number {
  const factor = TEN ** BigInt(decimals);
  const scaled = value.numerator * factor;
  const magnitude = scaled < ZERO ? -scaled : scaled;
  const rounded = (TWO * magnitude + value.denominator) / (TWO * value.denominator);
  return Number(scaled < ZERO ? -rounded : rounded) / Number(factor);
}

/** Round a JS number to `decimals` places by SQL's rule, reading its decimal text exactly. */
export function roundTo(value: number, decimals = 2): number {
  const exact = toExactFraction(value);
  return exact ? roundExact(exact, decimals) : value;
}

/**
 * An exact fraction with a power-of-ten denominator as plain decimal text, so a money formatter
 * reads the whole value rather than a figure already rounded to the paisa.
 */
export function exactFractionText(value: ExactFraction): string {
  const scale = value.denominator.toString().length - 1;
  const negative = value.numerator < ZERO;
  const digits = (negative ? -value.numerator : value.numerator)
    .toString()
    .padStart(scale + 1, "0");
  const whole = digits.slice(0, digits.length - scale);
  const text = scale === 0 ? whole : `${whole}.${digits.slice(digits.length - scale)}`;
  return negative ? `-${text}` : text;
}
