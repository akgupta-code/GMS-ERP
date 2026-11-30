"use client";

import { CheckIcon, PlusIcon, SearchIcon } from "lucide-react";
import {
  type ChangeEvent,
  type FormEvent,
  type MouseEvent,
  useCallback,
  useId,
  useRef,
  useState,
} from "react";
import { useRole } from "@/components/providers/role-provider";
import { MasterRecordSheet } from "@/components/sheets/master-record-sheet";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { formRecords } from "@/lib/factory/form-context";
import { matchesCustomerFields } from "@/lib/masters/customers";
import type { MasterRecord } from "@/lib/masters/master-data";
import type { BookingCustomer } from "@/types/sale-bookings";

interface SaleBookingCustomerFormProps {
  /** Inline creation is hidden from employees. */
  allowCreateCustomer?: boolean;
  /** The customer lookup the form context read returned, in `list_booking_customers` order. */
  customers: readonly BookingCustomer[];
  onCancel: () => void;
  onContinue: (customerId: string) => void;
  /** The factory rows the customer master sheet names; absent reads as none. */
  records?: FactoryRecords;
}

/** The customer sheet reads no factory record; a stable empty set keeps its prop quiet. */
const NO_FACTORY_RECORDS = formRecords();

export function SaleBookingCustomerForm({
  allowCreateCustomer = true,
  customers,
  onCancel,
  onContinue,
  records,
}: SaleBookingCustomerFormProps) {
  const { role } = useRole();
  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState<string | undefined>();
  const [creating, setCreating] = useState(false);
  const createButton = useRef<HTMLButtonElement>(null);
  const id = useId();
  const selectedCustomer = customers.find((customer) => customer.customerId === customerId);
  const visible = customers
    .toReversed()
    .filter((customer) => matchesCustomerFields(customer, search));
  const changeSearch = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setSearch(event.target.value);
    setCustomerId(undefined);
  }, []);
  const chooseCustomer = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    const nextId = event.currentTarget.dataset.customer;
    if (nextId) setCustomerId(nextId);
  }, []);
  const createCustomer = useCallback(() => setCreating(true), []);
  const created = useCallback((customer: MasterRecord) => {
    setCustomerId(customer.id);
    setSearch("");
    setCreating(false);
  }, []);
  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (selectedCustomer) onContinue(selectedCustomer.customerId);
    },
    [onContinue, selectedCustomer]
  );

  return (
    <>
      <form className="flex min-h-0 flex-col gap-5" onSubmit={submit}>
        <FieldGroup className="gap-4">
          {allowCreateCustomer && role === "admin" && (
            <Button
              aria-expanded={creating}
              aria-haspopup="dialog"
              className="w-full justify-start"
              onClick={createCustomer}
              ref={createButton}
              type="button"
              variant="outline"
            >
              <PlusIcon data-icon="inline-start" />
              Create new customer
            </Button>
          )}
          <Field>
            <FieldLabel htmlFor={id}>Select an existing customer</FieldLabel>
            <InputGroup>
              <InputGroupInput
                autoComplete="off"
                id={id}
                onChange={changeSearch}
                placeholder="Search name or phone…"
                value={search}
              />
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
            </InputGroup>
          </Field>
          {visible.length > 0 ? (
            <ul aria-label="Customers" className="max-h-72 divide-y overflow-y-auto border">
              {visible.map((customer) => {
                const [contact] = customer.contacts;
                const detail = [
                  customer.customerType === "agent" ? "Agent" : "Individual",
                  customer.agencyName,
                  contact?.name,
                  contact?.phones[0],
                ]
                  .filter(Boolean)
                  .join(" · ");
                const selected = customer.customerId === customerId;
                return (
                  <li key={customer.customerId}>
                    <Button
                      aria-pressed={selected}
                      className="h-auto min-h-16 w-full justify-between gap-4 whitespace-normal px-3 py-3 text-left focus-visible:ring-inset"
                      data-customer={customer.customerId}
                      onClick={chooseCustomer}
                      type="button"
                      variant={selected ? "secondary" : "ghost"}
                    >
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="wrap-break-word font-semibold">{customer.name}</span>
                        <span className="wrap-break-word font-normal text-muted-foreground">
                          {detail}
                        </span>
                      </span>
                      <span className="flex size-4 shrink-0 items-center justify-center">
                        {selected && <CheckIcon aria-hidden="true" />}
                      </span>
                    </Button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>
                  {customers.length > 0 ? "No matching customers" : "No customers found"}
                </EmptyTitle>
              </EmptyHeader>
            </Empty>
          )}
        </FieldGroup>
        <div className="erp-modal-form-actions flex flex-wrap justify-end gap-2">
          <Button onClick={onCancel} type="button" variant="outline">
            Cancel
          </Button>
          <Button disabled={!selectedCustomer} type="submit">
            Continue
          </Button>
        </div>
      </form>
      <MasterRecordSheet
        allowDependencyCreation={false}
        category="customers"
        finalFocus={createButton}
        onOpenChange={setCreating}
        onSave={created}
        open={creating}
        records={records ?? NO_FACTORY_RECORDS}
      />
    </>
  );
}
