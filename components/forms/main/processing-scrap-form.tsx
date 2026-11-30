"use client";

import { type ChangeEvent, type FormEvent, useCallback, useId, useState } from "react";
import { SlabSelection } from "@/components/forms/fields/slab-selection";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { SCRAP_REASON_MAX_LENGTH } from "@/constants/slab-scrap";
import type { FactoryRecord } from "@/lib/factory/data";
import { slabScrapInputSchema } from "@/lib/validations/slab-scrap";
import type { SlabScrapInput } from "@/types/slab-scrap";
import { pluralize } from "@/utils/pluralize";

interface ProcessingScrapFormProps {
  initialReason: string;
  initialSelectedIds: string[];
  onCancel: () => void;
  onSave: (input: SlabScrapInput) => void;
  slabs: FactoryRecord[];
}

export function ProcessingScrapForm({
  initialReason,
  initialSelectedIds,
  onCancel,
  onSave,
  slabs,
}: ProcessingScrapFormProps) {
  const id = useId();
  const [selectedIds, setSelectedIds] = useState(initialSelectedIds);
  const [reason, setReason] = useState(initialReason);
  const [error, setError] = useState<string | null>(null);
  const changeReason = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => setReason(event.target.value),
    []
  );
  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      event.stopPropagation();
      const parsed = slabScrapInputSchema.safeParse({ reason, selectedIds });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "Check the selected slabs and reason.");
        return;
      }
      onSave(parsed.data);
    },
    [onSave, reason, selectedIds]
  );

  return (
    <form className="flex min-h-0 flex-col gap-5" onSubmit={submit}>
      <FieldGroup>
        <FieldSet aria-label="Slabs to scrap">
          <SlabSelection
            candidates={slabs}
            hidePieceSelectorWhenSingle
            onChange={setSelectedIds}
            selectedIds={selectedIds}
            slabs={slabs}
          />
        </FieldSet>
        <Field>
          <FieldLabel htmlFor={`${id}-reason`}>Scrap reason</FieldLabel>
          <Textarea
            id={`${id}-reason`}
            maxLength={SCRAP_REASON_MAX_LENGTH}
            onChange={changeReason}
            required
            value={reason}
          />
        </Field>
        {error !== null && <FieldError role="alert">{error}</FieldError>}
      </FieldGroup>
      <div className="erp-modal-form-actions flex flex-wrap justify-end gap-2">
        <Button onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <Button
          disabled={selectedIds.length === 0 || reason.trim().length === 0}
          type="submit"
          variant="destructive"
        >
          Confirm scrap · {pluralize(selectedIds.length, "slab")}
        </Button>
      </div>
    </form>
  );
}
