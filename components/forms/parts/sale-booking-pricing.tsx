"use client";

import { OperationInput } from "@/components/forms/fields/operation-input";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import type { FactoryDraft, FactoryRecords } from "@/lib/factory/factory-operations";
import type { AccessRole } from "@/lib/shell/access";
import { getBookingLotLabel } from "@/utils/sale-booking-records";

interface SaleBookingPricingProps {
  draft: FactoryDraft;
  onValueChange: (key: string, value: string) => void;
  records: FactoryRecords;
  role: AccessRole;
}

export function SaleBookingPricing({
  draft,
  onValueChange,
  records,
  role,
}: SaleBookingPricingProps) {
  if (role !== "admin" || !draft.lotIds?.length) return null;
  return (
    <FieldSet>
      <FieldLegend>Agreed sale terms</FieldLegend>
      <FieldGroup className="grid gap-5 sm:grid-cols-2">
        {draft.lotIds.map((id) => (
          <OperationInput
            field={{
              key: `price::${id}`,
              label: `${getBookingLotLabel(id, records)} · Agreed rate`,
              optional: true,
              type: "number",
            }}
            key={id}
            onChange={onValueChange}
            unit="₹ / sq. ft."
            value={draft.lotPrices?.[id] ?? ""}
          />
        ))}
      </FieldGroup>
    </FieldSet>
  );
}
