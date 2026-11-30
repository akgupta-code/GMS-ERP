import type { FactoryRecords } from "@/lib/factory/factory-operations";
import type { MasterRecord } from "@/lib/masters/master-data";
import { quarryColoursSchema } from "@/lib/validations/master-data";

/** The colour ids this quarry's purchases already use. */
function getUsedQuarryColourIds(quarryId: string, records: FactoryRecords): string[] {
  return [
    ...new Set(
      records.blocks
        .filter((block) => block.operation?.values.quarry === quarryId)
        .map((block) => block.operation?.values.colour ?? "")
        .filter(Boolean)
    ),
  ];
}

/**
 * Colours used by a quarry's purchases keep their names. The submitted list is compared by the
 * name each used colour id had before this save, so a rename or a removal is refused.
 */
export function validateQuarryColours(
  colours: string[],
  existing: MasterRecord | undefined,
  quarryId: string,
  records: FactoryRecords
): string | null {
  const parsed = quarryColoursSchema.safeParse(colours);
  if (!parsed.success) {
    return parsed.error.issues[0].message;
  }
  const previousNames = new Map(
    (existing?.colourIds ?? []).map((id, index) => [id, existing?.colours?.[index] ?? ""])
  );
  const used = getUsedQuarryColourIds(quarryId, records);
  if (used.some((id) => !colours.includes(previousNames.get(id) ?? ""))) {
    return "Colours used by this quarry's purchases cannot be renamed or removed.";
  }
  return null;
}
