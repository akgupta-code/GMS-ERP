import { toExactFraction } from "@/utils/exact-decimal";

/**
 * The power rate the engine derives from a period's three inputs, in ₹ per sq. ft.:
 * `round(fixed ÷ estimate + variable, 2)`, half away from zero on the paisa, exactly as
 * `app_private.master_rate_change_core` computes it. `null` while an input is missing or out of range,
 * so the editor shows a dash instead of a figure the database would refuse.
 */
export function derivedPowerRate(
  fixedAmount: string,
  productionEstimate: string,
  variableRate: string
): number | null {
  const fixed = toExactFraction(fixedAmount);
  const estimate = toExactFraction(productionEstimate);
  const variable = toExactFraction(variableRate);
  if (
    !(fixed && estimate && variable) ||
    fixed.numerator < BigInt(0) ||
    estimate.numerator <= BigInt(0) ||
    variable.numerator < BigInt(0)
  ) {
    return null;
  }
  // fixed ÷ estimate + variable, over the common denominator fixed.den × estimate.num × variable.den.
  const denominator = fixed.denominator * estimate.numerator * variable.denominator;
  const numerator =
    fixed.numerator * estimate.denominator * variable.denominator +
    variable.numerator * fixed.denominator * estimate.numerator;
  // Round the value to paise, half away from zero; every input is non-negative.
  const paise = (BigInt(2) * numerator * BigInt(100) + denominator) / (BigInt(2) * denominator);
  return Number(paise) / 100;
}
