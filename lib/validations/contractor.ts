import { z } from "zod";
import { CONTRACTOR_MAX_AMOUNT } from "@/constants/contractors";
import { roundTo } from "@/utils/exact-decimal";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const decimalPattern = /^([0-9]+(\.[0-9]*)?|\.[0-9]+)([eE][+-]?[0-9]{1,3})?$/;

const nameMessage = "Enter a contractor name (up to 100 characters).";
const startDateMessage = "Enter a valid start date on or before today.";
const ratesMessage = "Add at least one contractor rate.";
const rateDateMessage = "Each rate needs a valid effective date on or after the start date.";
const rateMessage = "Contractor rates must be greater than zero.";
const duplicateRateDateMessage = "Only one rate is allowed per effective date.";
const startRateMessage = "The initial rate must cover the contractor start date.";
const paymentDateMessage =
  "Enter a valid payment date from the contractor start date through today.";
const paymentAmountMessage = "Payment amount must be positive with at most two decimal places.";

/** Calendar-valid YYYY-MM-DD guard (`validContractorDate`). */
function validDate(value: string): boolean {
  if (!datePattern.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Rate schema: a positive decimal up to the supported currency range. */
function validRate(value: string): boolean {
  const text = value.trim();
  const rate = Number(text);
  return (
    Boolean(text) &&
    decimalPattern.test(text) &&
    Number.isFinite(rate) &&
    rate > 0 &&
    rate <= CONTRACTOR_MAX_AMOUNT
  );
}

/**
 * Server request schema for the contractors master. The rate rules live in one ordered
 * refinement so the reported message follows the per-rate order: date, rate,
 * duplicate date, then the initial-rate rule.
 */
export const contractorSchema = z
  .strictObject({
    expectedActiveContractorId: z.uuid("Select an existing contractor.").nullable(),
    expectedVersion: z.number().int().positive().nullable(),
    name: z.string().trim().min(1, nameMessage).max(100, nameMessage),
    rates: z.array(z.strictObject({ effectiveOn: z.string(), rate: z.string() })),
    startDate: z.string().trim().refine(validDate, startDateMessage),
  })
  .superRefine(({ rates, startDate }, context) => {
    if (rates.length === 0) {
      context.addIssue({ code: "custom", message: ratesMessage, path: ["rates"] });
      return;
    }
    const dates = new Set<string>();
    for (const [index, rate] of rates.entries()) {
      const effectiveOn = rate.effectiveOn.trim();
      if (!validDate(effectiveOn) || effectiveOn < startDate) {
        context.addIssue({
          code: "custom",
          message: rateDateMessage,
          path: ["rates", index, "effectiveOn"],
        });
        return;
      }
      if (!validRate(rate.rate)) {
        context.addIssue({
          code: "custom",
          message: rateMessage,
          path: ["rates", index, "rate"],
        });
        return;
      }
      if (dates.has(effectiveOn)) {
        context.addIssue({
          code: "custom",
          message: duplicateRateDateMessage,
          path: ["rates", index, "effectiveOn"],
        });
        return;
      }
      dates.add(effectiveOn);
    }
    if (!dates.has(startDate)) {
      context.addIssue({ code: "custom", message: startRateMessage, path: ["rates"] });
    }
  });

export const contractorPaymentSchema = z.strictObject({
  amount: z
    .string()
    .trim()
    .min(1, paymentAmountMessage)
    .max(100, paymentAmountMessage)
    .regex(decimalPattern, paymentAmountMessage)
    .refine((value) => {
      const amount = Number(value);
      return (
        Number.isFinite(amount) &&
        amount > 0 &&
        Math.abs(amount) <= CONTRACTOR_MAX_AMOUNT &&
        roundTo(amount, 2) === amount
      );
    }, paymentAmountMessage),
  date: z.string().trim().refine(validDate, paymentDateMessage),
  expectedVersion: z.number().int().positive(),
  notes: z.string().trim(),
  reference: z.string().trim(),
});

export type ContractorInput = z.infer<typeof contractorSchema>;
export type ContractorPaymentInput = z.infer<typeof contractorPaymentSchema>;
