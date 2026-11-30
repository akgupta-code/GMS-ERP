"use client";

import { useRef } from "react";
import { MasterCreateAction } from "@/components/forms/fields/master-create-action";
import { useMasterData } from "@/components/providers/master-data-provider";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { type FactoryRecords, money } from "@/lib/factory/factory-operations";

interface ReceivingTransportRateFieldProps {
  records: FactoryRecords;
  values: Record<string, string>;
}

export function ReceivingTransportRateField({ records, values }: ReceivingTransportRateFieldProps) {
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const { data } = useMasterData();
  const carrier = data.carriers.find((item) => item.id === values.carrier);
  const quarry = data.quarries.find((item) => item.id === values.quarry);
  const rate = data.transport.find(
    (item) => item.values.carrierId === carrier?.id && item.values.quarryId === quarry?.id
  );
  if (!(carrier && quarry) || Object.hasOwn(values, "appliedTransportRate")) {
    return null;
  }
  return (
    <Field aria-label="Delivery charge" ref={fieldRef} tabIndex={-1}>
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <FieldLabel>Delivery charge</FieldLabel>
        <MasterCreateAction
          category="transport"
          finalFocus={fieldRef}
          fixedValues={{ carrierId: carrier.id, quarryId: quarry.id }}
          hidden={Boolean(rate)}
          label="Set transport rate"
          records={records}
        />
      </div>
      <FieldDescription aria-live="polite">
        {rate
          ? `${money(Number(rate.values.rate), 2)} / trip`
          : "No delivery rate is configured for this carrier and quarry. Set one before saving."}
      </FieldDescription>
    </Field>
  );
}
