import { toExactFraction } from "@/utils/exact-decimal";

/** A money figure: exact numeric text, a JS number, or a missing value. */
type MoneyInput = string | number | null | undefined;

const ZERO = BigInt(0);
const ONE = BigInt(1);
const TWO = BigInt(2);
const TEN = BigInt(10);
const NO_VALUE = "—";
// Float noise (0.1 + 0.2 = 0.30000000000000004, or a double's 232.22999999) sits far below a paisa.
// Every figure is read at this many decimals first, so noise never moves a paisa boundary.
const NOISE_DECIMALS = 10;
const PAISE_DECIMALS = 2;
const NOISE_PER_PAISE = TEN ** BigInt(NOISE_DECIMALS - PAISE_DECIMALS);
const PAISE_PER_RUPEE = TEN ** BigInt(PAISE_DECIMALS);
const INR = new Intl.NumberFormat("en-IN", {
  currency: "INR",
  maximumFractionDigits: PAISE_DECIMALS,
  minimumFractionDigits: PAISE_DECIMALS,
  style: "currency",
});
const WHOLE_RUPEES = new Intl.NumberFormat("en-IN", {
  currency: "INR",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
  style: "currency",
});

/** `numerator ÷ denominator` (denominator > 0), rounded half away from zero. */
function divideRounded(numerator: bigint, denominator: bigint): bigint {
  const magnitude = numerator < ZERO ? -numerator : numerator;
  const quotient = (TWO * magnitude + denominator) / (TWO * denominator);
  return numerator < ZERO ? -quotient : quotient;
}

/** `numerator ÷ denominator` (denominator > 0), rounded toward +∞. */
function divideCeiling(numerator: bigint, denominator: bigint): bigint {
  // BigInt division truncates toward zero, which already is the ceiling for a negative value.
  const quotient = numerator / denominator;
  return numerator > ZERO && numerator % denominator !== ZERO ? quotient + ONE : quotient;
}

/** The value read exactly and noise-normalised to NOISE_DECIMALS, as an integer; null when not a number. */
function normalisedNoise(value: MoneyInput): bigint | null {
  const exact = toExactFraction(value ?? undefined);
  if (!exact) {
    return null;
  }
  return divideRounded(exact.numerator * TEN ** BigInt(NOISE_DECIMALS), exact.denominator);
}

/** Whole rupees drop the fraction (`₹1,000`); any other value keeps the paisa (`₹1,250.50`). */
function formatPaise(paise: bigint): string {
  const rupees = Number(paise) / Number(PAISE_PER_RUPEE);
  return paise % PAISE_PER_RUPEE === ZERO ? WHOLE_RUPEES.format(rupees) : INR.format(rupees);
}

/**
 * An internal cost in rupees, rounded UP to the paisa (toward +∞, so −5.001 shows −₹5).
 * `—` for a missing or non-numeric value.
 */
export function formatCost(value: MoneyInput): string {
  const noise = normalisedNoise(value);
  return noise === null ? NO_VALUE : formatPaise(divideCeiling(noise, NOISE_PER_PAISE));
}

/**
 * A real amount (owed or paid) in rupees, rounded to the paisa, half away from zero.
 * `—` for a missing or non-numeric value.
 */
export function formatAmount(value: MoneyInput): string {
  const noise = normalisedNoise(value);
  return noise === null ? NO_VALUE : formatPaise(divideRounded(noise, NOISE_PER_PAISE));
}
