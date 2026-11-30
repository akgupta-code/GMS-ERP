/**
 * A count with its noun: "1 block", "2 blocks". A preformatted count string, such as a grouped
 * number, is printed as given.
 */
export function pluralize(
  count: number | string,
  singular: string,
  plural = `${singular}s`
): string {
  return `${count} ${pluralNoun(count, singular, plural)}`;
}

/** The noun alone for a count, for labels that print the count themselves. */
export function pluralNoun(
  count: number | string,
  singular: string,
  plural = `${singular}s`
): string {
  return Number(count) === 1 ? singular : plural;
}
