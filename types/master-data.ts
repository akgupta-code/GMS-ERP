import type { MasterRecord } from "@/lib/masters/master-data";

export type MasterSaveResult = { error: string } | { record: MasterRecord };
