"use client";

import { format, isValid, parseISO } from "date-fns";
import { ArrowLeftIcon } from "lucide-react";
import {
  type ChangeEvent,
  type FormEvent,
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { DatePicker } from "@/components/forms/fields/date-picker";
import { useContractorData } from "@/components/providers/contractor-data-provider";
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
import { Input } from "@/components/ui/input";
import { MASTER_LOCK_REASONS } from "@/constants/master-lock-reasons";
import { createRecordId } from "@/lib/factory/create-record-id";
import type { MasterRecord } from "@/lib/masters/master-data";
import { contractorMasterDraftSchema } from "@/lib/validations/contractors";
import type { ContractorRate } from "@/types/contractor";

interface ContractorMasterFormProps {
  onCancel: () => void;
  onSave: (record: MasterRecord) => void;
  record?: MasterRecord;
}

export function ContractorMasterForm({ onCancel, onSave, record }: ContractorMasterFormProps) {
  const { contractors } = useContractorData();
  const activeContractor = contractors.find((item) => !item.contractor?.archivedOn);
  const [name, setName] = useState(record?.values.name ?? "");
  const [startDate, setStartDate] = useState(
    record?.values.startDate ?? format(new Date(), "yyyy-MM-dd")
  );
  const existingRates = record?.contractor?.rates ?? [];
  const finalizedMonths = record?.contractor?.finalizedMonths ?? [];
  const isRateFinalized = (item: ContractorRate) =>
    finalizedMonths.some((month) => item.effectiveOn <= month.through);
  const [rates, setRates] = useState<ContractorRate[]>(existingRates);
  const [effectiveOn, setEffectiveOn] = useState(
    existingRates[0]?.effectiveOn ?? format(new Date(), "yyyy-MM-dd")
  );
  const [rate, setRate] = useState(existingRates[0]?.rate ?? "");
  const [error, setError] = useState("");
  const [reviewedContractorId, setReviewedContractorId] = useState<string | null>(null);
  const reviewing = activeContractor?.id === reviewedContractorId;
  const reviewHeadingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (reviewing) reviewHeadingRef.current?.focus();
  }, [reviewing]);
  const backToDetails = useCallback(() => setReviewedContractorId(null), []);
  const updateName = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setName(event.target.value),
    []
  );
  const updateStartDate = useCallback(
    (value: string) => {
      setStartDate(value);
      if (!record) setEffectiveOn(value);
    },
    [record]
  );
  const updateRate = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setRate(event.target.value),
    []
  );
  const updateEffectiveOn = useCallback((value: string) => setEffectiveOn(value), []);
  const updateRateDate = useCallback((rateId: string, value: string) => {
    setRates((current) =>
      current.map((item) => (item.id === rateId ? { ...item, effectiveOn: value } : item))
    );
  }, []);
  const updateHistoricalRate = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const id = event.currentTarget.dataset.rateId;
    if (id)
      setRates((current) =>
        current.map((item) => (item.id === id ? { ...item, rate: event.target.value } : item))
      );
  }, []);

  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!contractorMasterDraftSchema.safeParse({ name, rate, startDate }).success) {
        setError("Enter a contractor name, start date, and a rate greater than zero.");
        return;
      }
      if (!record && activeContractor && !reviewing) {
        setError("");
        setReviewedContractorId(activeContractor.id);
        return;
      }
      const revisedRates = record ? rates : [{ effectiveOn, id: createRecordId(), rate }];
      onSave({
        contractor: {
          ...record?.contractor,
          payments: record?.contractor?.payments ?? [],
          rates: revisedRates,
        },
        id: record?.id ?? createRecordId(),
        values: {
          name: name.trim(),
          startDate,
        },
      });
    },
    [activeContractor, effectiveOn, name, onSave, rate, rates, record, reviewing, startDate]
  );

  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
      <div className="min-h-0 flex-1 overflow-y-auto p-5" hidden={reviewing}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="contractor-name">Contractor name</FieldLabel>
            <Input id="contractor-name" onChange={updateName} required value={name} />
          </Field>
          <Field>
            <FieldLabel htmlFor="contractor-start">Start date</FieldLabel>
            <DatePicker
              disabled={Boolean(record)}
              id="contractor-start"
              max={format(new Date(), "yyyy-MM-dd")}
              onChange={updateStartDate}
              required
              value={startDate}
            />
            {record ? (
              <FieldDescription>{MASTER_LOCK_REASONS.contractors.startDate}</FieldDescription>
            ) : null}
          </Field>
          {record ? null : (
            <FieldGroup className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="contractor-rate">Initial rate (₹ / sq. ft.)</FieldLabel>
                <Input
                  id="contractor-rate"
                  inputMode="decimal"
                  min="0.01"
                  onChange={updateRate}
                  required
                  step="0.01"
                  type="number"
                  value={rate}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="contractor-effective">Effective on</FieldLabel>
                <DatePicker
                  id="contractor-effective"
                  onChange={updateEffectiveOn}
                  required
                  value={effectiveOn}
                />
              </Field>
            </FieldGroup>
          )}
          {record ? (
            <FieldSet>
              <FieldLegend variant="label">Rate history</FieldLegend>
              <FieldDescription>
                Rates follow the production date. Finalized periods cannot be repriced.
              </FieldDescription>
              {rates.map((item) => {
                const finalized = isRateFinalized(item);
                return (
                  <Fragment key={item.id}>
                    <FieldGroup className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field>
                        <FieldLabel htmlFor={`rate-date-${item.id}`}>Effective on</FieldLabel>
                        <RateDatePicker
                          disabled={finalized}
                          onChange={updateRateDate}
                          rate={item}
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor={`rate-value-${item.id}`}>
                          Rate (₹ / sq. ft.)
                        </FieldLabel>
                        <Input
                          data-rate-id={item.id}
                          disabled={finalized}
                          id={`rate-value-${item.id}`}
                          inputMode="decimal"
                          min="0.01"
                          onChange={updateHistoricalRate}
                          required
                          step="0.01"
                          type="number"
                          value={item.rate}
                        />
                      </Field>
                    </FieldGroup>
                    {finalized ? (
                      <FieldDescription>
                        {MASTER_LOCK_REASONS.contractors.rateFinalized}
                      </FieldDescription>
                    ) : null}
                  </Fragment>
                );
              })}
            </FieldSet>
          ) : null}
          {error ? <FieldError role="alert">{error}</FieldError> : null}
        </FieldGroup>
      </div>
      {reviewing && activeContractor ? (
        <section
          aria-label="Review contractor change"
          className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5"
        >
          <h3 className="font-heading font-semibold text-base" ref={reviewHeadingRef} tabIndex={-1}>
            Confirm contractor change
          </h3>
          <dl className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <dt className="text-muted-foreground text-xs">New active contractor</dt>
              <dd className="wrap-break-word font-medium">{name.trim()}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-muted-foreground text-xs">Starts on</dt>
              <dd>{reviewDate(startDate)}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-muted-foreground text-xs">Initial rate / sq. ft.</dt>
              <dd className="tabular-nums">
                {new Intl.NumberFormat("en-IN", { currency: "INR", style: "currency" }).format(
                  Number(rate)
                )}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-muted-foreground text-xs">Rate effective on</dt>
              <dd>{reviewDate(effectiveOn)}</dd>
            </div>
          </dl>
          <p className="text-sm">
            {activeContractor.values.name} will become inactive from {reviewDate(startDate)}. Their
            earnings through the previous day will be finalized permanently.
          </p>
          <p className="text-muted-foreground text-sm">
            Their ledger and outstanding balance stay on their own account. You can still record
            settlement payments. No payment or balance transfer is created by this change.
          </p>
        </section>
      ) : null}
      <div className="erp-sheet-form-footer flex justify-end gap-2 border-t bg-card p-5">
        <Button onClick={reviewing ? backToDetails : onCancel} type="button" variant="outline">
          {reviewing ? (
            <>
              <ArrowLeftIcon data-icon="inline-start" />
              Back to details
            </>
          ) : (
            "Cancel"
          )}
        </Button>
        <Button type="submit">
          {contractorSubmitLabel(Boolean(record), Boolean(activeContractor), reviewing)}
        </Button>
      </div>
    </form>
  );
}

function contractorSubmitLabel(editing: boolean, replacing: boolean, reviewing: boolean): string {
  if (editing) return "Save contractor";
  if (reviewing) return "Confirm change";
  return replacing ? "Review change" : "Add contractor";
}

function reviewDate(value: string): string {
  const date = parseISO(value);
  return isValid(date) ? format(date, "d MMM yyyy") : value;
}

interface RateDatePickerProps {
  disabled: boolean;
  onChange: (rateId: string, value: string) => void;
  rate: ContractorRate;
}

function RateDatePicker({ disabled, onChange, rate }: RateDatePickerProps) {
  const changeDate = useCallback((value: string) => onChange(rate.id, value), [onChange, rate.id]);
  return (
    <DatePicker
      disabled={disabled}
      id={`rate-date-${rate.id}`}
      onChange={changeDate}
      required
      value={rate.effectiveOn}
    />
  );
}
