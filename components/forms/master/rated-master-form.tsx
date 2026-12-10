"use client";

import {
  type FormEvent,
  type ReactNode,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { EffectiveOnField } from "@/components/forms/fields/effective-on-field";
import { MasterRecordField } from "@/components/forms/fields/master-record-field";
import { RateField } from "@/components/forms/fields/rate-field";
import { MasterPriceHistory } from "@/components/forms/parts/master-price-history";
import { MasterRateReview } from "@/components/forms/parts/master-rate-review";
import { LoadingAction } from "@/components/shared/loading-action";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { MASTER_RATE_EMPTY_MESSAGES, RATE_DATE_EMPTY_MESSAGE } from "@/constants/master-rates";
import { RATED_MASTER_SPECS } from "@/constants/rated-master-specs";
import { useMasterRateFlow } from "@/hooks/use-master-rate-flow";
import { useMasterRecordForm } from "@/hooks/use-master-record-form";
import { useMasterRecordMutations } from "@/hooks/use-master-record-mutations";
import { factoryDayKey } from "@/lib/daybook/factory-time";
import { formatMasterRateAmount, type MasterRecord, masterConfig } from "@/lib/masters/master-data";
import { masterAmountSchema, masterTextSchema } from "@/lib/validations/master-amount";
import type { MasterFormInput } from "@/types/master-form";
import type { MasterRateError, MasterRateField, MasterRatePeriod } from "@/types/master-rate";
import type { IdentityField, RatedCategory, RatedMasterSpec } from "@/types/rated-master";
import { formatDisplayDate } from "@/utils/format-date";

/** A refusal that a date already starts a rate. A date that starts a period is corrected, so only the floor's date can refuse. */
const DUPLICATE_DATE_PATTERN = /already starts on this date/;
/** The refusal when a date's period could not be read from the server. */
const CHECK_FAILED_MESSAGE = "This rate could not be checked. Check the connection and try again.";

interface RatedMasterFormProps extends Omit<MasterFormInput, "category"> {
  category: RatedCategory;
}

type Flow = ReturnType<typeof useMasterRateFlow>;

/** Whether a typed amount differs from the rate in force, compared as numbers ("500" = "500.00"). */
function differs(value: string, current: string | undefined): boolean {
  if (current === undefined) {
    return false;
  }
  if (value.trim() === "") {
    return true;
  }
  return Number(value) !== Number(current);
}

/** The message for an amount that cannot be saved: the empty copy, else the schema's own message. */
function amountMessage(value: string, label: string, empty: string): string | null {
  if (value.trim() === "") {
    return empty;
  }
  const parsed = masterAmountSchema(label).safeParse(value);
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? null);
}

/** A field's message: the refusal that names it, else the field's own message once it was touched. */
function fieldMessage(
  refusal: MasterRateError | null,
  field: MasterRateField,
  touched: boolean,
  own: string | null
): string | null {
  if (refusal?.field === field) {
    return refusal.message;
  }
  return touched ? own : null;
}

/** Whether one identity field differs from the saved row. Text compares trimmed; the rest compare ids or choices. */
function identityFieldChanged(field: IdentityField, value: string, saved: string): boolean {
  return field.kind === "text" ? value.trim() !== saved.trim() : value !== saved;
}

/** Whether one identity field holds a value the master accepts. */
function identityFieldValid(
  field: IdentityField,
  value: string,
  label: string,
  choices: readonly string[]
): boolean {
  if (field.kind === "text") {
    return masterTextSchema(label).safeParse(value).success;
  }
  if (field.kind === "choice") {
    return choices.includes(value);
  }
  return value !== "";
}

/**
 * The rate as the input first shows it: "500.00" opens as "500". Only the seed is normalised; what the
 * user types is kept as typed.
 */
function seedAmount(value: string | undefined): string | undefined {
  if (value === undefined || value.trim() === "" || Number.isNaN(Number(value))) {
    return value;
  }
  return String(Number(value));
}

/** The record the form's state starts from: the saved row, with its rate seeded for the input. */
function seededRecord(record: MasterRecord | undefined, rateKey: string): MasterRecord | undefined {
  if (!record) {
    return undefined;
  }
  const seed = seedAmount(record.values[rateKey]);
  return seed === undefined ? record : { ...record, values: { ...record.values, [rateKey]: seed } };
}

interface RateRules {
  dateError: string | null;
  rateChanged: boolean;
  rateError: string | null;
  rateReady: boolean;
}

interface RateRuleInput {
  baseline: string | undefined;
  dateDraft: string;
  datePeriod: MasterRatePeriod | null;
  dateTouched: boolean;
  editing: boolean;
  empty: string;
  historyLoading: boolean;
  label: string;
  rateTouched: boolean;
  rateValue: string;
  refusal: MasterRateError | null;
}

/**
 * What a rated edit has changed, and which message sits under the rate and the date. A date whose
 * period already has the typed amount has nothing to change, so Save stays off.
 */
function rateRules(input: RateRuleInput): RateRules {
  const { baseline, dateDraft, dateTouched, datePeriod, editing, empty, historyLoading } = input;
  const rateChanged = editing && differs(input.rateValue, baseline);
  const rateMessageText = amountMessage(input.rateValue, input.label, empty);
  const sameAsPeriod =
    datePeriod !== null &&
    rateMessageText === null &&
    Number(input.rateValue) === Number(datePeriod.rate);
  const dateEmpty = dateTouched && rateChanged && dateDraft === "";
  const rateReady =
    rateMessageText === null && dateDraft !== "" && !historyLoading && !sameAsPeriod;
  return {
    dateError: fieldMessage(input.refusal, "effectiveOn", dateEmpty, RATE_DATE_EMPTY_MESSAGE),
    rateChanged,
    rateError: fieldMessage(input.refusal, "rate", input.rateTouched, rateMessageText),
    rateReady,
  };
}

interface PersistIdentityInput {
  mutations: ReturnType<typeof useMasterRecordMutations>;
  original: MasterRecord;
  saved: Record<string, string>;
  setOriginal: (record: MasterRecord) => void;
  spec: RatedMasterSpec;
  values: Record<string, string>;
}

/**
 * The identity's own save, through the master's PATCH. Returns the refusal's message, or null once it
 * is saved. The PATCH returns the row's new version, which the next save names.
 */
async function persistIdentity({
  mutations,
  original,
  saved,
  setOriginal,
  spec,
  values,
}: PersistIdentityInput): Promise<string | null> {
  const nextValues: Record<string, string> = { ...values };
  for (const field of spec.identity) {
    const value = values[field.key] ?? "";
    nextValues[field.key] = field.kind === "text" ? value.trim() : value;
  }
  // The identity save never carries a typed rate: the rate applies through its own review.
  nextValues[spec.rateKey] = saved[spec.rateKey] ?? values[spec.rateKey] ?? "";
  const result = await mutations.save({ id: original.id, values: nextValues }, original);
  if ("error" in result) {
    return result.error;
  }
  setOriginal({
    ...original,
    values: { ...original.values, ...nextValues },
    version: result.record.version ?? original.version,
  });
  return null;
}

interface RatedSaveInput {
  identityChanged: boolean;
  onSave: (record: MasterRecord) => void;
  original: MasterRecord | undefined;
  rates: Flow;
  saved: Record<string, string>;
  setOriginal: (record: MasterRecord) => void;
  spec: RatedMasterSpec;
  values: Record<string, string>;
}

/**
 * The review's save, and the removal's. The identity saves first, then the rate: a refused identity
 * stops here with nothing applied; a refused rate returns to the form with the identity saved and the
 * rate and date kept. A removal stays in the sheet: it saves only the period, then the view refreshes.
 */
function useRatedSave({
  identityChanged,
  onSave,
  original,
  rates,
  saved,
  setOriginal,
  spec,
  values,
}: RatedSaveInput) {
  const mutations = useMasterRecordMutations(spec.category);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const finish = useCallback(
    async (work: () => Promise<void>) => {
      if (!original || savingRef.current) {
        return;
      }
      savingRef.current = true;
      setSaving(true);
      try {
        await work();
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    },
    [original]
  );

  const saveAll = useCallback(() => {
    if (!original) {
      return Promise.resolve();
    }
    return finish(async () => {
      if (identityChanged) {
        const refusal = await persistIdentity({
          mutations,
          original,
          saved,
          setOriginal,
          spec,
          values,
        });
        if (refusal !== null) {
          rates.backToView();
          rates.reportError({ field: null, message: refusal });
          return;
        }
      }
      if (await rates.confirm()) {
        onSave(original);
      }
    });
  }, [
    finish,
    identityChanged,
    mutations,
    onSave,
    original,
    rates,
    saved,
    setOriginal,
    spec,
    values,
  ]);

  const removeRate = useCallback(() => {
    if (!original) {
      return Promise.resolve();
    }
    return finish(async () => {
      await rates.confirm();
    });
  }, [finish, original, rates]);

  return { removeRate, saveAll, saving };
}

interface RatedStepsProps {
  editing: boolean;
  flow: Flow;
  identityChanged: boolean;
  identityRows: ReactNode;
}

/** The review that replaces the rate area while a change is previewed. */
function RatedSteps({ editing, flow, identityChanged, identityRows }: RatedStepsProps) {
  if (!editing || flow.viewing || flow.summary === null) {
    return null;
  }
  const namedPeriod = flow.mode !== null && flow.mode.action !== "add" ? flow.mode.period : null;
  if (flow.formReview) {
    return (
      <MasterRateReview
        changes={identityRows}
        namedPeriod={namedPeriod}
        periods={flow.periods}
        summary={flow.summary}
        title={identityChanged ? "Confirm changes" : "Confirm rate change"}
      />
    );
  }
  return (
    <MasterRateReview namedPeriod={namedPeriod} periods={flow.periods} summary={flow.summary} />
  );
}

interface RatedFooterProps {
  busy: boolean;
  canSave: boolean;
  editing: boolean;
  flow: Flow;
  onCancel: () => void;
  onRemove: () => void;
  onSaveAll: () => void;
  singular: string;
}

/**
 * The footer: Cancel and Save while viewing; Back and the review's save, or Remove for a removal. Save
 * stays busy and off while a change is previewed, looked up, or saved, so a second click does nothing.
 */
function RatedFooter({
  busy,
  canSave,
  editing,
  flow,
  onCancel,
  onRemove,
  onSaveAll,
  singular,
}: RatedFooterProps) {
  if (!editing || flow.viewing) {
    return (
      <div className="erp-sheet-form-footer flex justify-end gap-2 border-t bg-card p-5">
        <Button onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <LoadingAction disabled={!canSave} loading={busy} type="submit">
          {editing ? "Save changes" : `Add ${singular}`}
        </LoadingAction>
      </div>
    );
  }
  if (flow.mode?.action === "remove") {
    return (
      <div className="erp-sheet-form-footer flex justify-end gap-2 border-t bg-card p-5">
        <Button onClick={flow.backToView} type="button" variant="outline">
          Back
        </Button>
        <LoadingAction
          loading={busy || flow.applying}
          onClick={onRemove}
          type="button"
          variant="destructive"
        >
          Remove rate
        </LoadingAction>
      </div>
    );
  }
  return (
    <div className="erp-sheet-form-footer flex justify-end gap-2 border-t bg-card p-5">
      <Button onClick={flow.backToView} type="button" variant="outline">
        Back
      </Button>
      <LoadingAction loading={busy || flow.applying} onClick={onSaveAll} type="button">
        Save changes
      </LoadingAction>
    </div>
  );
}

interface IdentityReviewRowsProps {
  editing: boolean;
  labelOf: (key: string) => string;
  labels: Record<string, string> | undefined;
  picked: Record<string, string>;
  saved: Record<string, string>;
  spec: RatedMasterSpec;
  values: Record<string, string>;
}

/** The review's rows for each identity field that changed: "from → to", a picked row by its label. */
function IdentityReviewRows({
  editing,
  labelOf,
  labels,
  picked,
  saved,
  spec,
  values,
}: IdentityReviewRowsProps) {
  return (
    <>
      {spec.identity.map((field) => {
        const before = saved[field.key] ?? "";
        const now = values[field.key] ?? "";
        if (!(editing && identityFieldChanged(field, now, before))) {
          return null;
        }
        const dependency = field.kind === "dependency";
        const from = dependency ? (labels?.[field.key] ?? before) : before.trim();
        const to = dependency ? (picked[field.key] ?? now) : now.trim();
        return (
          <div className="flex flex-col gap-1" key={field.key}>
            <dt className="text-muted-foreground text-xs">{labelOf(field.key)}</dt>
            <dd className="text-sm">{`${from} → ${to}`}</dd>
          </div>
        );
      })}
    </>
  );
}

/**
 * A rated master's edit sheet, one pattern for every master with an amount: the identity fields save
 * directly; the rate is an input whose change is previewed and reviewed before it is saved, as a
 * correction of the period that starts on the chosen date or as a new period. Create keeps the plain
 * fields.
 */
export function RatedMasterForm(props: RatedMasterFormProps) {
  const { category, fixedLabels, fixedValues, onCancel, onCreateDependency, onSave, record } =
    props;
  const spec: RatedMasterSpec = RATED_MASTER_SPECS[category];
  // The master row as this sheet last saved it. A save moves its version, so the next save names the
  // version the last save returned, not the one the sheet opened with.
  const [original, setOriginal] = useState<MasterRecord | undefined>(record);
  const seeded = useMemo(() => seededRecord(original, spec.rateKey), [original, spec.rateKey]);
  const { error, inUse, isSaving, submit, update, values } = useMasterRecordForm({
    ...props,
    category,
    record: seeded,
  });
  const config = masterConfig[category];
  const rateField = config.fields.find((field) => field.key === spec.rateKey);
  const rateLabel = rateField?.label ?? "";
  const labelOf = useCallback(
    (key: string) => config.fields.find((field) => field.key === key)?.label ?? key,
    [config]
  );
  const rates = useMasterRateFlow({
    kind: spec.kind,
    ownerId: record?.id ?? "",
    rateLabel,
    savedRate: values[spec.rateKey],
  });
  const identityErrorId = useId();
  const editing = Boolean(record);
  const saved: Record<string, string> = original?.values ?? {};
  const [dateDraft, setDateDraft] = useState("");
  const [dateTouched, setDateTouched] = useState(false);
  const [rateTouched, setRateTouched] = useState(false);
  const [identityTouched, setIdentityTouched] = useState(false);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [previewing, setPreviewing] = useState(false);
  const previewingRef = useRef<boolean>(false);

  const identityChanged =
    editing &&
    spec.identity.some((field) =>
      identityFieldChanged(field, values[field.key] ?? "", saved[field.key] ?? "")
    );
  const identityOk = spec.identity.every((field) =>
    identityFieldValid(field, values[field.key] ?? "", labelOf(field.key), spec.choices ?? [])
  );
  // A date older than the loaded pages can't be matched here; the period that starts on it is read at review.
  const datePeriod =
    editing && dateDraft !== ""
      ? (rates.periods.find((period) => !period.isFloor && period.effectiveOn === dateDraft) ??
        null)
      : null;
  const { dateError, rateChanged, rateError, rateReady } = rateRules({
    baseline: rates.currentAmount,
    dateDraft,
    datePeriod,
    dateTouched,
    editing,
    empty: MASTER_RATE_EMPTY_MESSAGES[spec.kind],
    historyLoading: rates.historyLoading,
    label: rateLabel,
    rateTouched,
    rateValue: values[spec.rateKey] ?? "",
    refusal: rates.error,
  });
  const canSave =
    !editing || ((identityChanged || rateChanged) && identityOk && (!rateChanged || rateReady));
  const { removeRate, saveAll, saving } = useRatedSave({
    identityChanged,
    onSave,
    original,
    rates,
    saved,
    setOriginal: (next) => setOriginal(next),
    spec,
    values,
  });

  // A typed amount that first differs from the rate in force brings today's date; back to the rate in
  // force, the date is dropped, so the next change starts from today again.
  const changeRate = useCallback(
    (next: string) => {
      const wasChanged = differs(values[spec.rateKey] ?? "", rates.currentAmount);
      const nowChanged = differs(next, rates.currentAmount);
      update(spec.rateKey, next);
      if (nowChanged && !wasChanged) {
        setDateDraft(factoryDayKey());
      }
      if (!nowChanged) {
        setDateDraft("");
        setDateTouched(false);
      }
    },
    [rates.currentAmount, spec.rateKey, update, values]
  );
  const touchRate = useCallback(() => setRateTouched(true), []);
  const touchIdentity = useCallback(() => setIdentityTouched(true), []);
  const changeDate = useCallback((value: string) => {
    setDateDraft(value);
    if (value === "") {
      setDateTouched(true);
    }
  }, []);

  // A typed identity value, and the label of a row picked from a list, for the review's wording.
  const changeIdentity = useCallback(
    (key: string, value: string, label?: string) => {
      update(key, value);
      if (label !== undefined) {
        setPicked((previous) => ({ ...previous, [key]: label }));
      }
    },
    [update]
  );

  const { findPeriodOn, reportError } = rates;
  const reviewRate = useCallback(() => {
    if (previewingRef.current) {
      return;
    }
    previewingRef.current = true;
    setPreviewing(true);
    const review = async () => {
      let match = datePeriod;
      if (match === null && rates.hasOlder && dateDraft !== "") {
        match = await findPeriodOn(dateDraft);
        if (match !== null && Number(match.rate) === Number(values[spec.rateKey])) {
          reportError({
            field: "rate",
            message: `${formatMasterRateAmount(match.rate)} already applies from ${formatDisplayDate(match.effectiveOn)}.`,
          });
          return;
        }
      }
      const refusal = await rates.reviewTypedRate(
        { effectiveOn: dateDraft, rate: values[spec.rateKey] ?? "" },
        match
      );
      if (refusal && DUPLICATE_DATE_PATTERN.test(refusal.message)) {
        reportError({ field: "effectiveOn", message: refusal.message });
      }
    };
    review()
      .catch(() => reportError({ field: null, message: CHECK_FAILED_MESSAGE }))
      .finally(() => {
        previewingRef.current = false;
        setPreviewing(false);
      });
  }, [dateDraft, datePeriod, findPeriodOn, rates, reportError, spec.rateKey, values]);

  const submitForm = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      if (!editing) {
        submit(event);
        return;
      }
      event.preventDefault();
      if (!(rates.viewing && canSave)) {
        return;
      }
      if (rateChanged) {
        reviewRate();
        return;
      }
      // An identity change alone saves as the master always has: no review, no rate.
      submit(event);
    },
    [canSave, editing, rateChanged, rates.viewing, reviewRate, submit]
  );

  const renderIdentity = (field: IdentityField): ReactNode => {
    const fieldConfig = config.fields.find((item) => item.key === field.key);
    if (!fieldConfig) {
      return null;
    }
    const message =
      field.kind === "text" &&
      identityTouched &&
      !identityFieldValid(field, values[field.key] ?? "", fieldConfig.label, [])
        ? (masterTextSchema(fieldConfig.label).safeParse(values[field.key] ?? "").error?.issues[0]
            ?.message ?? null)
        : null;
    return (
      <div key={field.key}>
        <MasterRecordField
          category={category}
          describedBy={message ? identityErrorId : undefined}
          field={fieldConfig}
          fixed={Boolean(fixedValues && Object.hasOwn(fixedValues, field.key))}
          invalid={message !== null}
          locked={inUse && fieldConfig.type !== "number"}
          lockedReason={spec.lockReasons[field.key]}
          onChange={changeIdentity}
          onCreateDependency={onCreateDependency}
          selectedLabel={record?.labels?.[field.key] ?? fixedLabels?.[field.key]}
          value={values[field.key] ?? ""}
        />
        {message ? (
          <FieldError id={identityErrorId} role="alert">
            {message}
          </FieldError>
        ) : null}
      </div>
    );
  };

  const renderRate = (): ReactNode => {
    if (!rateField) {
      return null;
    }
    if (editing) {
      return (
        <RateField
          flow={rates}
          input={{
            error: rateError,
            onBlur: touchRate,
            onChange: changeRate,
            value: values[spec.rateKey] ?? "",
          }}
        />
      );
    }
    return (
      <MasterRecordField
        category={category}
        field={rateField}
        fixed={Boolean(fixedValues && Object.hasOwn(fixedValues, rateField.key))}
        locked={inUse && rateField.type !== "number"}
        onChange={update}
        onCreateDependency={onCreateDependency}
        value={values[rateField.key] ?? ""}
      />
    );
  };

  // A refusal that names no field (a removal, a whole-change refusal, a failed identity save) shows here.
  const viewRefusal = rates.error?.field === null ? rates.error.message : null;

  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={submitForm}>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <div hidden={!rates.viewing}>
          <FieldGroup onBlurCapture={touchIdentity}>
            {spec.identity.map(renderIdentity)}
            {renderRate()}
            {editing && rateChanged ? (
              <EffectiveOnField error={dateError} onChange={changeDate} value={dateDraft} />
            ) : null}
            {viewRefusal ? <FieldError role="alert">{viewRefusal}</FieldError> : null}
            {error ? <FieldError role="alert">{error}</FieldError> : null}
          </FieldGroup>
          {editing ? (
            <div className="mt-5">
              <MasterPriceHistory flow={rates} />
            </div>
          ) : null}
        </div>
        <RatedSteps
          editing={editing}
          flow={rates}
          identityChanged={identityChanged}
          identityRows={
            <IdentityReviewRows
              editing={editing}
              labelOf={labelOf}
              labels={record?.labels}
              picked={picked}
              saved={saved}
              spec={spec}
              values={values}
            />
          }
        />
      </div>
      <RatedFooter
        busy={previewing || saving || isSaving}
        canSave={canSave}
        editing={editing}
        flow={rates}
        onCancel={onCancel}
        onRemove={removeRate}
        onSaveAll={saveAll}
        singular={config.singular}
      />
    </form>
  );
}
