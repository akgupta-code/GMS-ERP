/**
 * The name a member is shown by: their saved display name, or else the part of their email before `@`.
 * Display only: this fallback is never written to the database.
 */
export function effectiveDisplayName(displayName: string | null, email: string | null): string {
  const saved = displayName?.trim() ?? "";
  if (saved) return saved;
  const localPart = (email ?? "").split("@")[0] ?? "";
  return localPart.trim();
}
