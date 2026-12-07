"use client";

import { ArrowRightLeftIcon } from "lucide-react";
import { type FormEvent, useCallback, useId, useMemo, useState } from "react";
import { AsyncOptionCombobox } from "@/components/forms/fields/async-option-combobox";
import { SlabSelection } from "@/components/forms/fields/slab-selection";
import { FormContextError } from "@/components/forms/parts/form-context-state";
import { FormLoadingOverlay } from "@/components/forms/parts/form-loading-overlay";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal, slabArea } from "@/lib/factory/factory-operations";
import { type LotTransferInput, lotTransferInputSchema } from "@/lib/validations/lot-transfer";
import { useLotDestinationOptions } from "@/queries/lots/use-lot-destination-options";
import { useLotTransferContext } from "@/queries/lots/use-lot-transfer-context";
import type {
  LotDestinationOption,
  LotTransferContextRead,
  LotWriteTargets,
} from "@/types/lot-form-context";
import { pluralize } from "@/utils/pluralize";

/** The label the old `Select` showed: the lot code, then its name when it has one. */
function destinationLabel(option: LotDestinationOption): string {
  const reference = formatFactoryCode(option.lotCode);
  return option.name.trim() ? `${reference} · ${option.name}` : reference;
}

const destinationValue = (option: LotDestinationOption) => option.lotCode;

interface LotTransferFormProps {
  onCancel: () => void;
  onSave: (input: LotTransferInput, targets: LotWriteTargets) => void | Promise<void>;
  sourceLotId: string;
}

export function LotTransferForm({ onCancel, onSave, sourceLotId }: LotTransferFormProps) {
  const userId = useSessionUserId();
  const { data, error, isPending } = useLotTransferContext(userId, sourceLotId);
  if (!isPending && (error || !data)) {
    return <FormContextError message={error?.message ?? "The lot could not be loaded."} />;
  }
  // The body paints at once under the overlay. Its selection starts empty, and the keyed remount
  // when the read lands gives the picker and the slab list the loaded rows at mount.
  return (
    <FormLoadingOverlay loading={isPending}>
      <LotTransferFormBody
        data={data}
        key={isPending ? "pending" : "loaded"}
        onCancel={onCancel}
        onSave={onSave}
        sourceCode={sourceLotId}
      />
    </FormLoadingOverlay>
  );
}

interface LotTransferFormBodyProps {
  /** The movable members and the compact source-lot rows; absent while the read is pending. */
  data?: LotTransferContextRead;
  onCancel: () => void;
  onSave: (input: LotTransferInput, targets: LotWriteTargets) => void | Promise<void>;
  /** The source lot's `LOT-n` code, which the dialog addressed and the payload compares. */
  sourceCode: string;
}

function LotTransferFormBody({ data, onCancel, onSave, sourceCode }: LotTransferFormBodyProps) {
  const userId = useSessionUserId();
  const id = useId();
  // The guard's movable members, resolved against the compact rows' dimensions and statuses.
  const movable = useMemo(() => {
    if (!data) return [];
    const byId = new Map(data.slabs.map((slab) => [slab.id, slab]));
    return data.movable.flatMap((code) => {
      const slab = byId.get(code);
      return slab ? [slab] : [];
    });
  }, [data]);
  const destinations = useLotDestinationOptions(userId, data?.sourceLotId ?? null);
  const [destination, setDestination] = useState<LotDestinationOption | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  let destinationHelp: string | null = null;
  if (data !== undefined && movable.length === 0) {
    destinationHelp = "No slabs available.";
  } else if (data !== undefined && !destinations.isLoading && destinations.total === 0) {
    destinationHelp = "No other unreserved lots are available.";
  }
  const area = movable
    .filter((slab) => selectedIds.includes(slab.id))
    .reduce((sum, slab) => sum + slabArea(slab.operation?.values ?? {}), 0);
  const changeDestination = useCallback(
    (value: string | null) => {
      setDestination(
        value === null
          ? null
          : (destinations.rows.find((option) => option.lotCode === value) ?? null)
      );
      setError(null);
    },
    [destinations.rows]
  );
  const changeSlabs = useCallback((ids: string[]) => {
    setSelectedIds(ids);
    setError(null);
  }, []);
  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!data) return;
      const parsed = lotTransferInputSchema.safeParse({
        destinationLotId: destination?.lotCode ?? "",
        selectedIds,
        sourceLotId: sourceCode,
      });
      if (!parsed.success) {
        setError(
          parsed.error.issues[0]?.message ?? "Check the selected slabs and destination lot."
        );
        return;
      }
      setSubmitting(true);
      try {
        await onSave(parsed.data, {
          ...(destination === null
            ? {}
            : {
                destination: { expectedVersion: destination.version, recordId: destination.lotId },
              }),
          source: {
            expectedVersion: data.sourceVersion,
            recordId: data.sourceLotId,
          },
        });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not move slabs. Try again.");
      } finally {
        setSubmitting(false);
      }
    },
    [data, destination, onSave, selectedIds, sourceCode]
  );

  return (
    <form className="flex min-h-0 flex-col gap-5" onSubmit={submit}>
      <FieldGroup>
        <Field
          aria-describedby={destinationHelp ? `${id}-help` : undefined}
          data-disabled={destinations.total === 0}
        >
          <FieldLabel htmlFor={`${id}-destination`}>To lot</FieldLabel>
          <AsyncOptionCombobox
            aria-label="To lot"
            disabled={destinations.total === 0}
            emptyText="No other unreserved lots are available."
            fetcher={destinations.fetcher}
            getOptionLabel={destinationLabel}
            getOptionValue={destinationValue}
            id={`${id}-destination`}
            onChange={changeDestination}
            placeholder="Choose lot…"
            queryKey={destinations.queryKey}
            renderOption={destinationLabel}
            selected={destination === null ? [] : [destination]}
            value={destination?.lotCode ?? null}
          />
          {destinationHelp ? (
            <FieldDescription id={`${id}-help`}>{destinationHelp}</FieldDescription>
          ) : null}
        </Field>
        <FieldSet>
          <FieldLegend>Slabs</FieldLegend>
          <SlabSelection
            candidates={movable}
            loading={data === undefined}
            onChange={changeSlabs}
            selectedIds={selectedIds}
            slabs={data?.slabs ?? []}
          />
        </FieldSet>
        <p aria-live="polite" className="font-medium tabular-nums">
          {pluralize(selectedIds.length, "slab")} · {decimal(area)} sq. ft.
        </p>
        {error !== null && <FieldError role="alert">{error}</FieldError>}
      </FieldGroup>
      <div className="erp-modal-form-actions flex justify-end gap-2">
        <Button onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <Button
          disabled={!(data && destination) || selectedIds.length === 0 || submitting}
          type="submit"
        >
          <ArrowRightLeftIcon data-icon="inline-start" />
          Move slabs
        </Button>
      </div>
    </form>
  );
}
