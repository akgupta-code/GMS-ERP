import type { FactoryDraft } from "@/lib/factory/factory-operations";
import type { FormDraftEntry } from "@/lib/validations/form-drafts";

/** One server row a write addresses: its uuid and the version or revision the update expects. */
export interface FactoryWriteTarget {
  /** The version or revision the server read returned; it refuses a stale one. */
  expectedVersion: number;
  /** The row's uuid, not the code the UI shows. */
  recordId: string;
}

/** One code the UI shows and the uuid the server stores for it. */
export interface FactoryWriteIdPair {
  /** The code the draft and the form name, `LOT-7` or a slab code. */
  code: string;
  /** The row's uuid. */
  id: string;
}

/**
 * Code-to-uuid pairs a form read supplies, so a command resolves nothing from a shared list. A
 * command refuses a code the read did not supply rather than guessing.
 */
export interface FactoryWriteIds {
  /** Dressing entries (`DRS-4`) and their uuids, e.g. the entry a new piece was cut from. */
  dressing?: readonly FactoryWriteIdPair[];
  /** Lot codes (`LOT-7`) and their uuids. */
  lots?: readonly FactoryWriteIdPair[];
  /** Slab codes and their uuids. */
  slabs?: readonly FactoryWriteIdPair[];
}

/** The saved row an edit works on: what it is called, where it is written and whether it may be. */
export interface FactoryEditRow {
  /** Whether the row may be edited at all: the section rule, the server's answer. */
  canEdit: boolean;
  /** The code the UI shows, `DRS-12`. */
  reference: string;
  /** Absent when the row cannot be written; a save without it refuses. */
  target?: FactoryWriteTarget;
}

/** The row plus the stored draft the editor opens. */
export interface FactoryEditRecord extends FactoryEditRow {
  /** The stored draft. */
  draft: FactoryDraft;
}

/**
 * The per-section reads an editor needs, usually fed by the form context the section already reads
 * (`/api/<domain>/form-context?reference=`). A workspace passes one to `useFactoryRecordEditor` or
 * `useBookingsWorkspace`; a section with no editor (sales) keeps the default that loads nothing.
 */
export interface FactoryEditSource {
  /**
   * The saved draft and write target of one row, read fresh so a save sees the current version.
   * Null when the row no longer exists or holds no draft.
   */
  load: (reference: string) => Promise<FactoryEditRecord | null>;
  /**
   * Why a saved draft cannot resume here, or null when it can. Reproduces `formDraftResumeError`:
   * the role check, the source row's editability and the source snapshot.
   */
  resumeError: (entry: FormDraftEntry) => Promise<string | null>;
}
