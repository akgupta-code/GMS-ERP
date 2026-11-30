/**
 * Sale allowance % = (actual sq. ft. − billed sq. ft.) ÷ actual sq. ft. × 100, negative when the
 * billed area is larger. `null` unless both areas are positive (nothing to compare yet).
 * Unrounded: the sales summary shows it at the display precision.
 */
export function getSaleAllowance(actual: number, billed: number): number | null {
  if (!(Number.isFinite(actual) && Number.isFinite(billed) && actual > 0 && billed > 0)) {
    return null;
  }
  return ((actual - billed) / actual) * 100;
}
