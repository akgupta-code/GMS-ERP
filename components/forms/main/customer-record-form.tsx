"use client";

import { type ChangeEvent, type FormEvent, useCallback, useState } from "react";
import { CustomerContactFields } from "@/components/forms/fields/customer-contact-fields";
import { useRole } from "@/components/providers/role-provider";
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { MASTER_LOCK_REASONS } from "@/constants/master-lock-reasons";
import { useMasterRecordMutations } from "@/hooks/use-master-record-mutations";
import { createRecordId } from "@/lib/factory/create-record-id";
import type { CustomerContact } from "@/lib/masters/customers";
import type { MasterRecord } from "@/lib/masters/master-data";

export function CustomerRecordForm({
  record,
  onSave,
  onCancel,
}: {
  record?: MasterRecord;
  onSave: (record: MasterRecord) => void;
  onCancel: () => void;
}) {
  const { role } = useRole();
  const mutations = useMasterRecordMutations("customers");
  const [values, setValues] = useState<Record<string, string>>(() => ({
    agencyName: "",
    customerType: "direct",
    name: "",
    ...record?.values,
  }));
  const [contacts, setContacts] = useState<CustomerContact[]>(record?.contacts ?? []);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const inUse = Boolean(record?.used);
  const changeInput = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setError(null);
  }, []);
  const changeType = useCallback((next: string[]) => {
    if (next[0] === "direct" || next[0] === "agent") {
      setValues((current) => ({ ...current, customerType: next[0] }));
      setError(null);
    }
  }, []);
  const changeContacts = useCallback((next: CustomerContact[]) => {
    setContacts(next);
    setError(null);
  }, []);
  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      event.stopPropagation();
      if (role !== "admin" || isSaving) {
        return;
      }
      const nextRecord = { contacts, id: record?.id ?? createRecordId(), values };
      setIsSaving(true);
      try {
        const result = await mutations.save(nextRecord, record);
        if ("error" in result) {
          setError(result.error);
          return;
        }
        onSave(result.record);
      } finally {
        setIsSaving(false);
      }
    },
    [contacts, isSaving, mutations, onSave, record, role, values]
  );
  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <FieldGroup>
          <FieldSet>
            <FieldLegend>Customer details</FieldLegend>
            <FieldGroup>
              <Field data-disabled={inUse}>
                <FieldLabel htmlFor="customer-name">Name</FieldLabel>
                <Input
                  disabled={inUse}
                  id="customer-name"
                  maxLength={100}
                  name="name"
                  onChange={changeInput}
                  required
                  value={values.name}
                />
                {inUse ? (
                  <FieldDescription>{MASTER_LOCK_REASONS.customers.name}</FieldDescription>
                ) : null}
              </Field>
              <Field>
                <FieldLabel id="customer-type-label">Customer type</FieldLabel>
                <ToggleGroup
                  aria-labelledby="customer-type-label"
                  onValueChange={changeType}
                  value={[values.customerType]}
                  variant="outline"
                >
                  <ToggleGroupItem type="button" value="direct">
                    Individual
                  </ToggleGroupItem>
                  <ToggleGroupItem type="button" value="agent">
                    Agent
                  </ToggleGroupItem>
                </ToggleGroup>
              </Field>
              {values.customerType === "agent" && (
                <Field>
                  <FieldLabel htmlFor="customer-agency">Agency name (optional)</FieldLabel>
                  <Input
                    id="customer-agency"
                    maxLength={100}
                    name="agencyName"
                    onChange={changeInput}
                    value={values.agencyName}
                  />
                </Field>
              )}
            </FieldGroup>
          </FieldSet>
          <CustomerContactFields contacts={contacts} onChange={changeContacts} />
          {error ? <FieldError>{error}</FieldError> : null}
        </FieldGroup>
      </div>
      <div className="erp-sheet-form-footer flex justify-end gap-2 border-t bg-card p-5">
        <Button onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <Button type="submit">{record ? "Save changes" : "Add customer"}</Button>
      </div>
    </form>
  );
}
