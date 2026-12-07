import type { FactoryRecord } from "@/lib/factory/data";
import {
  type FactoryDraft,
  type FactoryRecords,
  getBilledQuantity,
  getBlockPurchaseAmount,
  newFactoryDraft,
  validateFactoryDraftLocal,
} from "@/lib/factory/factory-operations";
import { newFactoryDraftFromContext, nextBlockCodeFromContext } from "@/lib/factory/form-context";
import type { MasterData } from "@/lib/masters/master-data";
import {
  purchaseNotesSchema,
  purchaseReferenceSchema,
  purchaseRowsSchema,
} from "@/lib/validations/purchase";
import type { FactoryFormContext } from "@/types/factory-form-context";
import type { PurchaseEdit } from "@/types/purchase";

export const purchaseSharedKeys = ["quarry", "marked", "unit", "colour", "notes"] as const;

function nextPurchaseReference(blocks: readonly FactoryRecord[]): string {
  let sequence = 0;
  for (const block of blocks) {
    const reference = block.operation?.purchaseId ?? "";
    if (reference.startsWith("PUR-")) {
      sequence = Math.max(sequence, Number(reference.slice(4)) || 0);
    }
  }
  return `PUR-${sequence + 1}`;
}

/** The shared master labels a block row copies from its purchase batch. */
function sharedLabels(draft: FactoryDraft): Record<string, string> {
  return Object.fromEntries(
    purchaseSharedKeys.flatMap((key) => {
      const label = draft.labels?.[key];
      return label ? [[key, label] as const] : [];
    })
  );
}

function purchaseBatchDraft(base: FactoryDraft, id: string): FactoryDraft {
  const labels = sharedLabels(base);
  return {
    ...base,
    id,
    labels,
    lines: [{ id: "block-1", values: { billedQuantity: "", price: "" } }],
    purchaseId: id,
    values: Object.fromEntries(purchaseSharedKeys.map((key) => [key, base.values[key] ?? ""])),
  };
}

export function newPurchaseBatchDraft(records: FactoryRecords, master: MasterData): FactoryDraft {
  return purchaseBatchDraft(
    newFactoryDraft("blocks", records, master),
    nextPurchaseReference(records.blocks)
  );
}

/** The purchase's first draft from a form context; `nextPurchaseId` is the read's `PUR-n`. */
export function newPurchaseBatchDraftFromContext(
  context: FactoryFormContext,
  master: MasterData
): FactoryDraft {
  return purchaseBatchDraft(
    newFactoryDraftFromContext("blocks", context, master),
    context.nextPurchaseId ?? nextPurchaseReference(context.records.blocks)
  );
}

/**
 * The draft an edit opens with: the purchase's shared details and one row per saved block, keyed by
 * the block's code, so a save sends every block with its own price and billed quantity.
 */
export function purchaseEditDraft(purchase: PurchaseEdit): FactoryDraft {
  const reference = `PUR-${purchase.purchaseNumber}`;
  return {
    id: reference,
    labels: { colour: purchase.colourName, quarry: purchase.quarryName },
    lines: purchase.blocks.map((block) => ({
      id: block.code,
      values: { billedQuantity: block.billedQuantity ?? "", price: block.price },
    })),
    purchaseId: reference,
    selectedIds: [],
    values: {
      colour: purchase.colourId,
      marked: purchase.marked,
      notes: purchase.notes,
      quarry: purchase.quarryId,
      unit: purchase.unit,
    },
  };
}

function blockDrafts(draft: FactoryDraft, blockCode: (index: number) => string): FactoryDraft[] {
  return draft.lines.map((line, index) => ({
    id: blockCode(index),
    labels: sharedLabels(draft),
    lines: [],
    purchaseId: draft.id,
    selectedIds: [],
    values: {
      ...Object.fromEntries(purchaseSharedKeys.map((key) => [key, draft.values[key] ?? ""])),
      billedQuantity: draft.values.unit === "CBM" ? (line.values.billedQuantity ?? "") : "",
      price: line.values.price ?? "",
    },
  }));
}

// A new batch's codes are the next numbers; an edit's codes are the saved blocks' own.
function getPurchaseBlockDraftsLocal(
  draft: FactoryDraft,
  context: FactoryFormContext,
  editing: boolean
): FactoryDraft[] {
  return blockDrafts(draft, (index) =>
    editing
      ? (draft.lines[index]?.id ?? "")
      : nextBlockCodeFromContext(context, draft.values.quarry, draft.values.marked, index)
  );
}

export function getPurchaseBatchTotals(draft: FactoryDraft) {
  return draft.lines.reduce(
    (totals, line) => {
      const billedQuantity = draft.values.unit === "CBM" ? getBilledQuantity(line.values) : 0;
      return {
        amount: totals.amount + getBlockPurchaseAmount({ ...line.values, unit: draft.values.unit }),
        billedQuantity: totals.billedQuantity + billedQuantity,
        count: totals.count + 1,
      };
    },
    { amount: 0, billedQuantity: 0, count: 0 }
  );
}

/**
 * The purchase's form-local checks: the reference shape, the rows and notes, and every block's
 * master and code rules. "That purchase reference already exists" compares the batch with other
 * purchases, so the server owns it.
 */
export function validatePurchaseBatchLocal(
  draft: FactoryDraft,
  context: FactoryFormContext,
  master: MasterData,
  editing = false
): string | null {
  if (!purchaseReferenceSchema.safeParse({ id: draft.id, purchaseId: draft.purchaseId }).success) {
    return "Use the generated purchase reference.";
  }
  const rows = purchaseRowsSchema.safeParse(draft.lines);
  if (!rows.success) {
    return rows.error.issues[0]?.message ?? "Each block row must have its own identity.";
  }
  const notes = purchaseNotesSchema.safeParse(draft.values.notes || "");
  if (!notes.success) {
    return notes.error.issues[0]?.message ?? "Keep purchase notes within 1,000 characters.";
  }
  for (const [index, block] of getPurchaseBlockDraftsLocal(draft, context, editing).entries()) {
    // An edit passes the saved code as its editing id, which skips the new-block numbering rules.
    const error = validateFactoryDraftLocal(
      "blocks",
      block,
      context,
      master,
      "entry",
      editing ? block.id : undefined
    );
    if (error) {
      return `Block ${index + 1}: ${error}`;
    }
    if (
      !(
        Number.isFinite(getBilledQuantity(block.values)) &&
        Number.isFinite(getBlockPurchaseAmount(block.values))
      )
    ) {
      return `Block ${index + 1}: Billed quantity or price are too large.`;
    }
  }
  const totals = getPurchaseBatchTotals(draft);
  if (!(Number.isFinite(totals.billedQuantity) && Number.isFinite(totals.amount))) {
    return "The purchase totals are too large. Check billed quantities and prices.";
  }
  return null;
}
