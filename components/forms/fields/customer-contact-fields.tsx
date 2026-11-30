"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import { type ChangeEvent, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { createRecordId } from "@/lib/factory/create-record-id";
import type { CustomerContact, CustomerPhone } from "@/lib/masters/customers";

function CustomerPhoneField({
  phone,
  contactName,
  index,
  onChange,
  onRemove,
}: {
  phone: CustomerPhone;
  contactName: string;
  index: number;
  onChange: (phone: CustomerPhone) => void;
  onRemove: (id: string) => void;
}) {
  const changeNumber = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onChange({ ...phone, number: event.target.value }),
    [onChange, phone]
  );
  const remove = useCallback(() => onRemove(phone.id), [onRemove, phone.id]);
  return (
    <Field>
      <FieldLabel htmlFor={`customer-phone-${phone.id}`}>Phone number {index + 1}</FieldLabel>
      <div className="flex items-center gap-2">
        <Input
          autoComplete="tel"
          id={`customer-phone-${phone.id}`}
          onChange={changeNumber}
          placeholder="+91…"
          required
          type="tel"
          value={phone.number}
        />
        <Button
          aria-label={`Remove phone number ${index + 1} for ${contactName || "contact"}`}
          className="shrink-0"
          onClick={remove}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <Trash2Icon />
        </Button>
      </div>
    </Field>
  );
}

function CustomerContactField({
  contact,
  index,
  onChange,
  onRemove,
}: {
  contact: CustomerContact;
  index: number;
  onChange: (contact: CustomerContact) => void;
  onRemove: (id: string) => void;
}) {
  const changeName = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onChange({ ...contact, name: event.target.value }),
    [contact, onChange]
  );
  const changeStatus = useCallback(
    (next: string[]) => {
      if (next[0]) {
        onChange({ ...contact, isActive: next[0] === "active" });
      }
    },
    [contact, onChange]
  );
  const addPhone = useCallback(() => {
    onChange({
      ...contact,
      phones: [...contact.phones, { id: createRecordId(), number: "" }],
    });
  }, [contact, onChange]);
  const changePhone = useCallback(
    (phone: CustomerPhone) =>
      onChange({
        ...contact,
        phones: contact.phones.map((item) => (item.id === phone.id ? phone : item)),
      }),
    [contact, onChange]
  );
  const removePhone = useCallback(
    (id: string) =>
      onChange({ ...contact, phones: contact.phones.filter((phone) => phone.id !== id) }),
    [contact, onChange]
  );
  const remove = useCallback(() => onRemove(contact.id), [contact.id, onRemove]);
  const statusId = `customer-contact-status-${contact.id}`;
  return (
    <FieldSet className="min-w-0 border p-4">
      <FieldLegend variant="label">Contact {index + 1}</FieldLegend>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={`customer-contact-${contact.id}`}>Contact name</FieldLabel>
          <Input
            autoComplete="name"
            id={`customer-contact-${contact.id}`}
            maxLength={100}
            onChange={changeName}
            required
            value={contact.name}
          />
        </Field>
        <Field>
          <FieldLabel id={statusId}>Availability</FieldLabel>
          <ToggleGroup
            aria-labelledby={statusId}
            onValueChange={changeStatus}
            size="sm"
            value={[contact.isActive ? "active" : "inactive"]}
            variant="outline"
          >
            <ToggleGroupItem type="button" value="active">
              Active
            </ToggleGroupItem>
            <ToggleGroupItem type="button" value="inactive">
              Inactive
            </ToggleGroupItem>
          </ToggleGroup>
        </Field>
        {contact.phones.map((phone, phoneIndex) => (
          <CustomerPhoneField
            contactName={contact.name}
            index={phoneIndex}
            key={phone.id}
            onChange={changePhone}
            onRemove={removePhone}
            phone={phone}
          />
        ))}
        <div className="flex flex-wrap justify-between gap-2">
          <Button onClick={addPhone} size="sm" type="button" variant="outline">
            <PlusIcon data-icon="inline-start" />
            Add phone number
          </Button>
          <Button
            aria-label={`Remove ${contact.name || `contact ${index + 1}`}`}
            onClick={remove}
            size="sm"
            type="button"
            variant="ghost"
          >
            <Trash2Icon data-icon="inline-start" />
            Remove contact
          </Button>
        </div>
      </FieldGroup>
    </FieldSet>
  );
}

export function CustomerContactFields({
  contacts,
  onChange,
}: {
  contacts: CustomerContact[];
  onChange: (contacts: CustomerContact[]) => void;
}) {
  const addContact = useCallback(() => {
    onChange([...contacts, { id: createRecordId(), isActive: true, name: "", phones: [] }]);
  }, [contacts, onChange]);
  const changeContact = useCallback(
    (contact: CustomerContact) =>
      onChange(contacts.map((item) => (item.id === contact.id ? contact : item))),
    [contacts, onChange]
  );
  const removeContact = useCallback(
    (id: string) => onChange(contacts.filter((contact) => contact.id !== id)),
    [contacts, onChange]
  );
  return (
    <FieldSet>
      <FieldLegend>Contact persons</FieldLegend>
      <FieldGroup>
        {contacts.map((contact, index) => (
          <CustomerContactField
            contact={contact}
            index={index}
            key={contact.id}
            onChange={changeContact}
            onRemove={removeContact}
          />
        ))}
        <Button
          className="self-start"
          onClick={addContact}
          size="sm"
          type="button"
          variant="outline"
        >
          <PlusIcon data-icon="inline-start" />
          Add contact person
        </Button>
      </FieldGroup>
    </FieldSet>
  );
}
