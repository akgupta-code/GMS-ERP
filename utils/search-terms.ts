const SEARCH_TERMS_PATTERN = /\s+/;

/** The words a search matches: lower-cased, whitespace-split, one-letter words dropped beside longer ones. */
export function searchTerms(query: string): string[] {
  const words = query.trim().toLocaleLowerCase().split(SEARCH_TERMS_PATTERN).filter(Boolean);
  if (!words.some((word) => word.length > 1)) {
    return words;
  }
  return words.filter((word) => word.length > 1);
}
