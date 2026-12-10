"use client";

import {
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { EffectiveOnField } from "@/components/forms/fields/effective-on-field";
import { MasterRateReview } from "@/components/forms/parts/master-rate-review";
import { DataAreaError } from "@/components/shared/data-area-error";
import { LoadingAction } from "@/components/shared/loading-action";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { PowerCostFlow } from "@/hooks/use-power-cost-flow";
import { factoryDayKey } from "@/lib/daybook/factory-time";
import { formatMasterRateAmount } from "@/lib/masters/master-data";
import { isFirstRateDate } from "@/lib/masters/master-rates";
import { derivedPowerRate } from "@/lib/masters/power-cost";
import { type PowerInputField, powerInputSchema } from "@/lib/validations/master-rate";
import type { MasterRatePeriod } from "@/types/master-rate";
import { errorMessage } from "@/utils/error-message";
import { formatDisplayDate } from "@/utils/format-date";

/** What the sheet opened for: a new period from today, a correction of one period, or a removal. */
export type PowerCostSeed =
  | { mode: "add" }
  | { mode: "edit"; period: MasterRatePeriod }
  | { mode: "remove"; period: MasterRatePeriod };

interface PowerInputSpec {
  key: PowerInputField;
  label: string;
}

const INPUTS: readonly PowerInputSpec[] = [
  { key: "fixedAmount", label: "Monthly fixed amount (₹)" },
  { key: "productionEstimate", label: "Production estimate (sq. ft. / month)" },
  { key: "variableRate", label: "Variable cost / sq. ft. (₹)" },
];

type PowerValues = Record<PowerInputField, string>;
type PowerErrors = Record<PowerInputField, string | null>;

/** The rate as the input first shows it: "8.00" opens as "8". Only the seed is normalised. */
function seedText(value: string | null | undefined): string {
  if (value === null || value === undefined || value.trim() === "" || Number.isNaN(Number(value))) {
    return value ?? "";
  }
  return String(Number(value));
}

function seedValues(period: MasterRatePeriod | null): PowerValues {
  return {
    fixedAmount: seedText(period?.fixedAmount),
    productionEstimate: seedText(period?.productionEstimate),
    variableRate: seedText(period?.variableRate),
  };
}

/** The field's own message once it was touched with a value the database would refuse. */
function fieldError(field: PowerInputField, value: string, touched: boolean): string | null {
  if (!touched) {
    return null;
  }
  const parsed = powerInputSchema(field).safeParse(value);
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? null);
}

/** Whether any input differs from the period the sheet seeded it from. */
function inputsChanged(values: PowerValues, period: MasterRatePeriod | null): boolean {
  return INPUTS.some(({ key }) => Number(values[key]) !== Number(period?.[key] ?? Number.NaN));
}

interface PowerInputProps {
  error: string | null;
  label: string;
  name: PowerInputField;
  onChange: (field: PowerInputField, value: string) => void;
  onTouch: (field: PowerInputField) => void;
  value: string;
}

/** One of the three inputs, with its own stable handlers so the field is not rebuilt per render. */
function PowerInput({ error, label, name, onChange, onTouch, value }: PowerInputProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const changeTyped = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onChange(name, event.target.value),
    [name, onChange]
  );
  const touch = useCallback(() => onTouch(name), [name, onTouch]);
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        aria-describedby={error ? errorId : undefined}
        aria-invalid={error ? true : undefined}
        id={id}
        inputMode="decimal"
        min="0"
        onBlur={touch}
        onChange={changeTyped}
        step="0.01"
        type="number"
        value={value}
      />
      {error ? (
        <FieldError id={errorId} role="alert">
          {error}
        </FieldError>
      ) : null}
    </Field>
  );
}

/** A read-only value styled as an input: the derived rate, or the starting rate's fixed date. */
function ReadOnlyField({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <p
        className="flex h-8 items-center border border-input bg-muted/50 px-2.5 text-sm tabular-nums"
        id={id}
      >
        {children}
      </p>
    </Field>
  );
}

interface PowerCostFooterProps {
  applying: boolean;
  canSave: boolean;
  onBack: () => void;
  onCancel: () => void;
  onConfirm: () => void;
  previewing: boolean;
  ready: boolean;
  removal: boolean;
  viewing: boolean;
}

/** The sheet's footer: Cancel and Save while editing; Back and the review's save, or Remove. */
function PowerCostFooter({
  applying,
  canSave,
  onBack,
  onCancel,
  onConfirm,
  previewing,
  ready,
  removal,
  viewing,
}: PowerCostFooterProps) {
  if (removal) {
    return (
      <div className="erp-sheet-form-footer flex justify-end gap-2 border-t bg-card p-5">
        <Button onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <LoadingAction
          disabled={!ready}
          loading={applying}
          onClick={onConfirm}
          type="button"
          variant="destructive"
        >
          Remove rate
        </LoadingAction>
      </div>
    );
  }
  if (viewing) {
    return (
      <div className="erp-sheet-form-footer flex justify-end gap-2 border-t bg-card p-5">
        <Button onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <LoadingAction disabled={!canSave} loading={previewing} type="submit">
          Save changes
        </LoadingAction>
      </div>
    );
  }
  return (
    <div className="erp-sheet-form-footer flex justify-end gap-2 border-t bg-card p-5">
      <Button onClick={onBack} type="button" variant="outline">
        Back
      </Button>
      <LoadingAction disabled={!ready} loading={applying} onClick={onConfirm} type="button">
        Save changes
      </LoadingAction>
    </div>
  );
}

interface PowerCostReviewProps {
  flow: PowerCostFlow;
  namedPeriod: MasterRatePeriod | null;
  reviewing: boolean;
}

/** The review of a change (or its refusal), once the editor is out of the way. */
function PowerCostReview({ flow, namedPeriod, reviewing }: PowerCostReviewProps) {
  if (!reviewing) {
    return null;
  }
  if (flow.summary !== null) {
    return (
      <MasterRateReview namedPeriod={namedPeriod} periods={flow.periods} summary={flow.summary} />
    );
  }
  if (flow.error !== null && flow.error.field === null) {
    return <FieldError role="alert">{flow.error.message}</FieldError>;
  }
  return null;
}

interface PowerCostFormProps {
  flow: PowerCostFlow;
  onCancel: () => void;
  /** Called once the apply succeeds, so the sheet closes. */
  onSaved: () => void;
  /** The period the sheet opened for. An add seeds the date with today and the figures in force. */
  seed: PowerCostSeed;
}

/**
 * The power rate's one editor: the three inputs, seeded from the period in force (an add) or from the
 * named period (an edit or a removal), with the derived ₹ per sq. ft. shown read-only. A change is
 * previewed and reviewed before it is saved. The master is factory-wide and singular, so there is no
 * master row to name and none to create.
 */
export function PowerCostForm({ flow, seed, onCancel, onSaved }: PowerCostFormProps) {
  const seedPeriod = seed.mode === "add" ? flow.current : seed.period;
  const [values, setValues] = useState<PowerValues>(() => seedValues(seedPeriod));
  const [dateDraft, setDateDraft] = useState(
    seed.mode === "add" ? factoryDayKey() : seed.period.effectiveOn
  );
  const [touched, setTouched] = useState<Record<PowerInputField, boolean>>({
    fixedAmount: false,
    productionEstimate: false,
    variableRate: false,
  });
  const [previewing, setPreviewing] = useState(false);
  const derivedId = useId();
  const dateId = useId();
  // Which inputs the admin typed in, so a late history read fills only the untouched ones.
  const editedRef = useRef<Record<PowerInputField, boolean>>({
    fixedAmount: false,
    productionEstimate: false,
    variableRate: false,
  });
  const seededIdRef = useRef<string | null>(seedPeriod?.id ?? null);

  useEffect(() => {
    const period = flow.current;
    if (seed.mode !== "add" || period === null || seededIdRef.current === period.id) {
      return;
    }
    seededIdRef.current = period.id;
    setValues((previous) => ({
      fixedAmount: editedRef.current.fixedAmount
        ? previous.fixedAmount
        : seedText(period.fixedAmount),
      productionEstimate: editedRef.current.productionEstimate
        ? previous.productionEstimate
        : seedText(period.productionEstimate),
      variableRate: editedRef.current.variableRate
        ? previous.variableRate
        : seedText(period.variableRate),
    }));
  }, [flow.current, seed.mode]);

  const errors = useMemo<PowerErrors>(
    () => ({
      fixedAmount: fieldError("fixedAmount", values.fixedAmount, touched.fixedAmount),
      productionEstimate: fieldError(
        "productionEstimate",
        values.productionEstimate,
        touched.productionEstimate
      ),
      variableRate: fieldError("variableRate", values.variableRate, touched.variableRate),
    }),
    [touched, values]
  );
  const derived = derivedPowerRate(
    values.fixedAmount,
    values.productionEstimate,
    values.variableRate
  );
  const dateChanged = seed.mode !== "add" && dateDraft !== seed.period.effectiveOn;
  const changed = inputsChanged(values, seedPeriod) || dateChanged;
  // An add needs the history to decide add from a same-date correction; an edit already names its row.
  const waiting = seed.mode === "add" && flow.historyLoading;
  const canSave =
    seedPeriod !== null &&
    !waiting &&
    changed &&
    derived !== null &&
    dateDraft !== "" &&
    Object.values(errors).every((message) => message === null);
  const namedPeriod = flow.mode !== null && flow.mode.action !== "add" ? flow.mode.period : null;
  const removal = seed.mode === "remove";
  const reviewing = removal || !flow.viewing;
  // The starting rate's date cannot change, so the field shows it and offers no picker.
  const dateLocked = seed.mode === "edit" && isFirstRateDate(seed.period.effectiveOn);
  const loadError =
    seed.mode === "add" && flow.historyError && flow.periods.length === 0
      ? errorMessage(flow.historyError, "The rates could not be loaded.")
      : null;

  const changeValue = useCallback((field: PowerInputField, value: string) => {
    editedRef.current[field] = true;
    setValues((previous) => ({ ...previous, [field]: value }));
  }, []);
  const touch = useCallback((field: PowerInputField) => {
    setTouched((previous) => ({ ...previous, [field]: true }));
  }, []);
  const { refetchHistory } = flow;
  const retry = useCallback(() => {
    refetchHistory().catch(() => undefined);
  }, [refetchHistory]);

  const { reviewAdd, reviewEdit, reportError } = flow;
  const review = useCallback(async () => {
    if (previewing || seedPeriod === null) {
      return;
    }
    setPreviewing(true);
    try {
      const draft = { effectiveOn: dateDraft, ...values };
      if (seed.mode === "add") {
        await reviewAdd(draft);
      } else {
        await reviewEdit(seed.period, draft);
      }
    } catch {
      reportError({
        field: null,
        message: "This rate could not be checked. Check the connection and try again.",
      });
    } finally {
      setPreviewing(false);
    }
  }, [dateDraft, previewing, reportError, reviewAdd, reviewEdit, seed, seedPeriod, values]);

  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (flow.viewing && canSave) {
        review().catch(() => undefined);
      }
    },
    [canSave, flow.viewing, review]
  );
  const confirmChange = useCallback(() => {
    flow
      .confirm()
      .then((saved) => {
        if (saved) {
          onSaved();
        }
      })
      .catch(() => undefined);
  }, [flow, onSaved]);

  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {loadError === null ? null : (
          <div className="pb-4">
            <DataAreaError message={loadError} onRetry={retry} retryLabel="Try again" />
          </div>
        )}
        <div hidden={reviewing}>
          <FieldGroup>
            {INPUTS.map(({ key, label }) => (
              <PowerInput
                error={errors[key]}
                key={key}
                label={label}
                name={key}
                onChange={changeValue}
                onTouch={touch}
                value={values[key]}
              />
            ))}
            <ReadOnlyField id={derivedId} label="Cost / sq. ft. (₹)">
              {derived === null ? "—" : formatMasterRateAmount(derived)}
            </ReadOnlyField>
            {dateLocked ? (
              <ReadOnlyField id={dateId} label="Effective on">
                {formatDisplayDate(dateDraft)}
              </ReadOnlyField>
            ) : (
              <EffectiveOnField error={null} onChange={setDateDraft} value={dateDraft} />
            )}
            {flow.error?.field === null ? (
              <FieldError role="alert">{flow.error.message}</FieldError>
            ) : null}
          </FieldGroup>
        </div>
        <PowerCostReview flow={flow} namedPeriod={namedPeriod} reviewing={reviewing} />
      </div>
      <PowerCostFooter
        applying={flow.applying}
        canSave={canSave}
        onBack={flow.backToView}
        onCancel={onCancel}
        onConfirm={confirmChange}
        previewing={previewing || waiting}
        ready={flow.summary !== null}
        removal={removal}
        viewing={flow.viewing}
      />
    </form>
  );
}
