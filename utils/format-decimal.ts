const ALL_ZERO_FRACTION = /\.0+$/;

/** Fixed-digit text without an all-zero fraction; a `-0` left by rounding becomes `0`. */
export function dropZeroFraction(text: string): string {
  const trimmed = text.replace(ALL_ZERO_FRACTION, "");
  return trimmed === "-0" ? "0" : trimmed;
}

/** `value` at `digits` places, with the fraction dropped when it rounds to all zeros (`1,000`, `1,250.50`). */
export function formatDecimal(value: number, digits = 2): string {
  return dropZeroFraction(
    value.toLocaleString("en-IN", { maximumFractionDigits: digits, minimumFractionDigits: digits })
  );
}
