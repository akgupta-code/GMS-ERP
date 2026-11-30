"use client";

import { useRef } from "react";
import { MasterCreateAction } from "@/components/forms/fields/master-create-action";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { money } from "@/lib/factory/factory-operations";
import { useDeliveryCharge } from "@/queries/master-values/use-delivery-charge";

interface ReceivingTransportRateFieldProps {
  /** The draft's carrier and quarry labels, so a preset pair reads as names. */
  labels?: Record<string, string>;
  values: Record<string, string>;
}

/** The agreed delivery charge for the chosen carrier and quarry, read on demand. */
export function ReceivingTransportRateField({
  labels,
  values,
}: ReceivingTransportRateFieldProps) {
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const userId = useSessionUserId();
  const charge = useDeliveryCharge(userId, values.carrier, values.quarry);
  if (!(values.carrier && values.quarry) || Object.hasOwn(values, "appliedTransportRate")) {
    return null;
  }
  const rate = charge.data?.rate ?? null;
  return (
    <Field aria-label="Delivery charge" ref={fieldRef} tabIndex={-1}>
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <FieldLabel>Delivery charge</FieldLabel>
        <MasterCreateAction
          category="transport"
          finalFocus={fieldRef}
          fixedLabels={{ carrierId: labels?.carrier ?? "", quarryId: labels?.quarry ?? "" }}
          fixedValues={{ carrierId: values.carrier, quarryId: values.quarry }}
          hidden={charge.data?.exists ?? false}
          label="Set transport rate"
        />
      </div>
      <FieldDescription aria-live="polite">
        {rate !== null
          ? `${money(Number(rate), 2)} / trip`
          : "No delivery rate is configured for this carrier and quarry. Set one before saving."}
      </FieldDescription>
    </Field>
  );
}
