import type { MasterRecord } from "@/lib/masters/master-data";
import { quarryColoursSchema } from "@/lib/validations/master-data";

/**
 * The colour names must be non-empty, unique and short. A colour a purchase already uses keeps its
 * name; the server refuses the save with its own message when the list renames or drops one.
 */
export function validateQuarryColours(colours: string[]): string | null {
  const parsed = quarryColoursSchema.safeParse(colours);
  return parsed.success ? null : parsed.error.issues[0].message;
}

/** The names of the quarry's colours that purchases already use, so an edit keeps them. */
export function usedQuarryColourNames(record: MasterRecord): string[] {
  const names = new Map(
    (record.colourIds ?? []).map((id, index) => [id, record.colours?.[index] ?? ""])
  );
  return (record.usedColourIds ?? []).flatMap((id) => {
    const name = names.get(id);
    return name ? [name] : [];
  });
}
