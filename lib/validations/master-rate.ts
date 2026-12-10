import { z } from "zod";
import { FIRST_RATE_DATE } from "@/constants/master-rates";
import { masterAmountSchema } from "@/lib/validations/master-amount";
import { MASTER_RATE_ACTIONS, MASTER_RATE_KINDS, type RatedMasterKind } from "@/types/master-rate";

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const NUMERIC_TEXT_PATTERN = /^-?\d+(\.\d+)?$/;
const DATE_MESSAGE = "Enter a valid effective date.";
const CHANGE_MESSAGE = "Check the rate change and try again.";

/** The amount label each master's rate message uses, as the database words it. */
const RATE_LABELS: Record<RatedMasterKind, string> = {
  consumable: "cost / sq. ft. (₹)",
  dressing: "cost / cut (₹)",
  power: "cost / sq. ft. (₹)",
  sawing: "cost / sq. ft. (₹)",
  transport: "delivery charge (₹ / trip)",
};

const POWER_FIXED_LABEL = "the monthly electricity bill (₹)";
const POWER_ESTIMATE_MESSAGE = "Enter a production estimate greater than 0 sq. ft. per month.";
const POWER_ESTIMATE_LENGTH_MESSAGE = "Enter a production estimate (up to 100 characters).";
const DECIMAL_TEXT_PATTERN = /^([0-9]+(\.[0-9]*)?|\.[0-9]+)([eE][+-]?[0-9]{1,3})?$/;

/** The three inputs a power period takes, each with the database's own wording. */
export type PowerInputField = "fixedAmount" | "productionEstimate" | "variableRate";

const actionSchema = z.enum(MASTER_RATE_ACTIONS);
const kindSchema = z.enum(MASTER_RATE_KINDS);
const isoDateSchema = z.string().regex(ISO_DATE_PATTERN);
const countSchema = z.number().int().nonnegative();
const versionSchema = z.number().int().positive();

/** A real calendar day as `YYYY-MM-DD`: the shape, and a day the calendar has (no 2026-02-30). */
export function isCalendarDay(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** A calendar day on or after the floor, as the database's `parse_master_date` accepts it. */
function isEffectiveDate(value: string): boolean {
  return value >= FIRST_RATE_DATE && isCalendarDay(value);
}

const effectiveDateSchema = z.string().trim().refine(isEffectiveDate, DATE_MESSAGE);

function changeShape(kind: RatedMasterKind) {
  return {
    action: actionSchema,
    effectiveOn: effectiveDateSchema.nullable(),
    expectedVersion: versionSchema.nullable(),
    periodId: z.uuid().nullable(),
    rate: masterAmountSchema(RATE_LABELS[kind]).nullable(),
  };
}

interface ChangeValue {
  action: (typeof MASTER_RATE_ACTIONS)[number];
  effectiveOn: string | null;
  expectedVersion: number | null;
  periodId: string | null;
  rate: string | null;
}

/**
 * The shape rules the database also checks. Add takes no row id or version; edit and remove name
 * the row and its version; remove takes no date or amount; add and edit need both.
 */
function checkChange(kind: RatedMasterKind) {
  return (value: ChangeValue, context: z.RefinementCtx) => {
    const amountMessage = `Enter a non-negative amount for ${RATE_LABELS[kind]}.`;
    if (value.action === "remove") {
      if (value.effectiveOn !== null || value.rate !== null) {
        context.addIssue({ code: "custom", message: CHANGE_MESSAGE, path: ["action"] });
      }
    } else {
      if (value.effectiveOn === null) {
        context.addIssue({ code: "custom", message: DATE_MESSAGE, path: ["effectiveOn"] });
      }
      if (value.rate === null) {
        context.addIssue({ code: "custom", message: amountMessage, path: ["rate"] });
      }
    }
    const needsRow = value.action !== "add";
    if (needsRow !== (value.periodId !== null) || needsRow !== (value.expectedVersion !== null)) {
      context.addIssue({ code: "custom", message: CHANGE_MESSAGE, path: ["action"] });
    }
  };
}

/** The summary a preview returned, in the camelCase shape the client holds. */
export const masterRateGuardSchema = z.strictObject({
  changeId: z.uuid().nullable(),
  entries: z.strictObject({
    dressing: countSchema,
    power: countSchema,
    processing: countSchema,
    receipts: countSchema,
    sawing: countSchema,
  }),
  from: isoDateSchema,
  input: z.strictObject({
    action: actionSchema,
    effectiveOn: isoDateSchema.nullable(),
    expectedVersion: versionSchema.nullable(),
    fixedAmount: z.number().nonnegative().nullable(),
    kind: kindSchema,
    ownerId: z.uuid(),
    periodId: z.uuid().nullable(),
    productionEstimate: z.number().positive().nullable(),
    rate: z.number().nonnegative().nullable(),
    variableRate: z.number().nonnegative().nullable(),
  }),
  inWindow: countSchema,
  recorded: z.boolean(),
  soldSlabs: countSchema,
  to: isoDateSchema.nullable(),
  totalDifference: z.string().regex(NUMERIC_TEXT_PATTERN),
});

/** A proposed change for one master. The master comes from the route, so the body names none. */
export function masterRateChangeSchema(kind: RatedMasterKind) {
  return z.strictObject(changeShape(kind)).superRefine(checkChange(kind));
}

/** Apply: the same change, with the preview's summary as the guard the database compares. */
export function masterRateApplySchema(kind: RatedMasterKind) {
  return z
    .strictObject({ ...changeShape(kind), guard: masterRateGuardSchema })
    .superRefine(checkChange(kind));
}

/** The production estimate: a positive decimal, as the engine's `parse_master_amount` accepts it. */
const powerEstimateSchema = z
  .string()
  .trim()
  .min(1, POWER_ESTIMATE_LENGTH_MESSAGE)
  .max(100, POWER_ESTIMATE_LENGTH_MESSAGE)
  .regex(DECIMAL_TEXT_PATTERN, POWER_ESTIMATE_MESSAGE)
  .refine((value) => Number.isFinite(Number(value)) && Number(value) > 0, POWER_ESTIMATE_MESSAGE);

/** A power change: the three inputs the engine derives its rate from. */
function powerShape() {
  return {
    action: actionSchema,
    effectiveOn: effectiveDateSchema.nullable(),
    expectedVersion: versionSchema.nullable(),
    fixedAmount: masterAmountSchema(POWER_FIXED_LABEL).nullable(),
    periodId: z.uuid().nullable(),
    productionEstimate: powerEstimateSchema.nullable(),
    variableRate: masterAmountSchema(RATE_LABELS.sawing).nullable(),
  };
}

/** One power input's field schema, for the editor's inline messages. */
export function powerInputSchema(field: PowerInputField) {
  if (field === "productionEstimate") {
    return powerEstimateSchema;
  }
  return field === "fixedAmount"
    ? masterAmountSchema(POWER_FIXED_LABEL)
    : masterAmountSchema(RATE_LABELS.sawing);
}

interface PowerChangeValue {
  action: (typeof MASTER_RATE_ACTIONS)[number];
  effectiveOn: string | null;
  expectedVersion: number | null;
  fixedAmount: string | null;
  periodId: string | null;
  productionEstimate: string | null;
  variableRate: string | null;
}

/**
 * The shape rules the database also checks. A removal names the row and its version and carries no
 * date or input; an add or edit needs the date and all three inputs. The derived rate is never typed.
 */
function checkPowerChange(value: PowerChangeValue, context: z.RefinementCtx) {
  if (value.action === "remove") {
    if (
      value.effectiveOn !== null ||
      value.fixedAmount !== null ||
      value.productionEstimate !== null ||
      value.variableRate !== null
    ) {
      context.addIssue({ code: "custom", message: CHANGE_MESSAGE, path: ["action"] });
    }
  } else {
    if (value.effectiveOn === null) {
      context.addIssue({ code: "custom", message: DATE_MESSAGE, path: ["effectiveOn"] });
    }
    if (value.fixedAmount === null) {
      context.addIssue({
        code: "custom",
        message: `Enter a non-negative amount for ${POWER_FIXED_LABEL}.`,
        path: ["fixedAmount"],
      });
    }
    if (value.productionEstimate === null) {
      context.addIssue({
        code: "custom",
        message: POWER_ESTIMATE_MESSAGE,
        path: ["productionEstimate"],
      });
    }
    if (value.variableRate === null) {
      context.addIssue({
        code: "custom",
        message: `Enter a non-negative amount for ${RATE_LABELS.sawing}.`,
        path: ["variableRate"],
      });
    }
  }
  const needsRow = value.action !== "add";
  if (needsRow !== (value.periodId !== null) || needsRow !== (value.expectedVersion !== null)) {
    context.addIssue({ code: "custom", message: CHANGE_MESSAGE, path: ["action"] });
  }
}

export function powerCostChangeSchema() {
  return z.strictObject(powerShape()).superRefine(checkPowerChange);
}

export function powerCostApplySchema() {
  return z
    .strictObject({ ...powerShape(), guard: masterRateGuardSchema })
    .superRefine(checkPowerChange);
}
