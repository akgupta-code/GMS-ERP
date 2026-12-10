"use client";

import { useRef } from "react";
import { MasterCreateAction } from "@/components/forms/fields/master-create-action";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { entryDay, scheduledRate } from "@/lib/masters/master-schedule";
import { useMasterRateSchedules } from "@/queries/master-rates/use-master-rate-schedules";
import { useDeliveryCharge } from "@/queries/master-values/use-delivery-charge";
import { errorMessage } from "@/utils/error-message";
import { formatAmount } from "@/utils/format-money";

interface ReceivingTransportRateFieldProps {
  /** The draft's carrier and quarry labels, so a preset pair reads as names. */
  labels?: Record<string, string>;
  values: Record<string, string>;
}

const NO_RATE_MESSAGE =
  "No delivery rate is configured for this carrier and quarry. Set one before saving.";

type RateState = "error" | "hidden" | "none" | "pending" | "rate";

interface RateStateInput {
  chargeExists: boolean;
  chargePending: boolean;
  day: string;
  isAdmin: boolean;
  rate: string | undefined;
  scheduleError: boolean;
  schedulePending: boolean;
}

/**
 * What the line says. "none" is said only when the read loaded and covers no rate for an administrator,
 * or when an employee's pair does not exist. A pending or failed read is never "none".
 */
function rateState({
  chargeExists,
  chargePending,
  day,
  isAdmin,
  rate,
  scheduleError,
  schedulePending,
}: RateStateInput): RateState {
  if (!isAdmin) {
    if (chargePending) return "pending";
    return chargeExists ? "hidden" : "none";
  }
  if (scheduleError) return "error";
  if (schedulePending || day === "") return "pending";
  return rate === undefined ? "none" : "rate";
}

/**
 * The agreed delivery charge for the chosen carrier and quarry, in force on the received day. An
 * administrator reads the dated rows; an employee receives none, so only the pair's exists check
 * decides what an employee sees.
 */
export function ReceivingTransportRateField({ labels, values }: ReceivingTransportRateFieldProps) {
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const userId = useSessionUserId();
  const { role } = useRole();
  const charge = useDeliveryCharge(userId, values.carrier, values.quarry);
  // The same query the draft reads, so it is served from the cache rather than fetched again.
  const schedule = useMasterRateSchedules(userId, {
    carrierId: values.carrier || null,
    consumableIds: [],
    dressingIds: [],
    power: false,
    quarryId: values.quarry || null,
    sawingIds: [],
  });
  if (!(values.carrier && values.quarry) || Object.hasOwn(values, "appliedTransportRate")) {
    return null;
  }
  const day = entryDay("receiving", values);
  const rate = scheduledRate(schedule.data, "transport", null, day);
  const state = rateState({
    chargeExists: charge.data?.exists ?? false,
    chargePending: charge.isPending,
    day,
    isAdmin: role === "admin",
    rate,
    scheduleError: schedule.isError,
    schedulePending: schedule.isPending,
  });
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
      {state === "error" ? (
        <FieldError role="alert">
          {errorMessage(schedule.error, "The delivery charge could not be loaded.")}
        </FieldError>
      ) : (
        <FieldDescription aria-busy={state === "pending" || undefined} aria-live="polite">
          {state === "none" ? NO_RATE_MESSAGE : null}
          {state === "rate" ? `${formatAmount(rate)} / trip` : null}
        </FieldDescription>
      )}
    </Field>
  );
}
