"use client";

import { XIcon } from "lucide-react";
import { useCallback } from "react";
import { ProcessingScrapDialog } from "@/components/modals/processing-scrap-dialog";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";
import type { FactoryDraft, FactoryRecords } from "@/lib/factory/factory-operations";
import {
  formatSlabSerials,
  getSlabPieceCode,
  getSlabPieceOptions,
} from "@/lib/factory/slab-quick-selection";
import type { SlabScrapInput } from "@/types/slab-scrap";
import { pluralize } from "@/utils/pluralize";

interface ProcessingScrapOutcomesProps {
  draft: FactoryDraft;
  editing: boolean;
  onChange: (draft: FactoryDraft) => void;
  records: FactoryRecords;
}

export function ProcessingScrapOutcomes({
  draft,
  editing,
  onChange,
  records,
}: ProcessingScrapOutcomesProps) {
  const selected = records.slabs.filter((slab) => draft.selectedIds.includes(slab.id));
  const failed = draft.scrappedIds ?? [];
  const failedSlabs = records.slabs.filter((slab) => failed.includes(slab.id));
  const failedByPiece = getSlabPieceOptions(failedSlabs).map((piece) => ({
    piece: piece.label,
    serials: formatSlabSerials(
      failedSlabs.filter((slab) => getSlabPieceCode(slab) === piece.value).map((slab) => slab.id)
    ),
  }));
  const changeScrapped = useCallback(
    ({ selectedIds: scrappedIds, reason }: SlabScrapInput) =>
      onChange({
        ...draft,
        scrappedIds,
        scrapReason: reason,
      }),
    [draft, onChange]
  );
  const clearScrap = useCallback(
    () => onChange({ ...draft, scrappedIds: [], scrapReason: "" }),
    [draft, onChange]
  );
  if (!editing && selected.length === 0) {
    return null;
  }
  if (editing && failed.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col items-start gap-3">
      {!editing && (
        <div className="flex flex-wrap items-center gap-2">
          <ProcessingScrapDialog
            onSave={changeScrapped}
            reason={draft.scrapReason ?? ""}
            scrappedIds={failed}
            slabs={selected}
          />
          {failed.length > 0 && (
            <Button onClick={clearScrap} size="sm" type="button" variant="ghost">
              Remove scrap
            </Button>
          )}
        </div>
      )}
      {failed.length > 0 && (
        <FieldSet className="w-full">
          <FieldLegend>
            {pluralize(failed.length, "slab")} {editing ? "scrapped" : "marked for scrap"}
          </FieldLegend>
          <FieldDescription>
            {draft.scrapAfterProcessing === false
              ? "Legacy entry: scrapped slabs were excluded from this process and its charges. Recorded costs are preserved."
              : "These slabs complete this process and incur its consumable costs before moving to scrap. They cannot continue to the next process."}
          </FieldDescription>
          <div className="flex flex-col gap-3 border bg-muted/20 px-3 py-3">
            <div className="flex flex-col gap-2">
              {failedByPiece.map(({ piece, serials }) => (
                <div className="flex items-center gap-2 text-sm" key={piece}>
                  <XIcon aria-hidden="true" className="size-4 shrink-0 text-destructive/80" />
                  <span className="font-mono">{piece}</span>
                  <span className="text-muted-foreground">· {serials}</span>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-1 border-t pt-2">
              <span className="text-muted-foreground text-xs">Reason</span>
              <p className="text-sm">{draft.scrapReason?.trim() || "No reason recorded"}</p>
            </div>
          </div>
        </FieldSet>
      )}
    </div>
  );
}
