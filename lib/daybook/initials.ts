const WHITESPACE = /\s+/;

/** Up to two initials: the first letter of the first two words, or the first two letters of one word. */
export function initialsOf(name: string): string {
  const words = name.trim().split(WHITESPACE).filter(Boolean);
  if (words.length <= 1) return (words[0] ?? "").slice(0, 2).toUpperCase();
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
}
