import type { MasterRecord } from "@/lib/masters/master-data";

export type MasterSaveResult = { error: string } | { record: MasterRecord };

/** A saved master row: its id, and the version an edit left it at. A create returns no version. */
export interface MasterSavedRow {
  id: string;
  version: number | null;
}
