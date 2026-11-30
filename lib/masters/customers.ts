import { customerDetailsSchema } from "@/lib/validations/customers";
import { searchTerms } from "@/utils/search-terms";

export interface CustomerPhone {
  id: string;
  number: string;
}

export interface CustomerContact {
  id: string;
  isActive: boolean;
  name: string;
  phones: CustomerPhone[];
}

export function normalizeCustomerContacts(contacts: CustomerContact[]): CustomerContact[] {
  return contacts.map((contact) => ({
    ...contact,
    name: contact.name.trim(),
    phones: contact.phones.map((phone) => ({ ...phone, number: phone.number.trim() })),
  }));
}

export function validateCustomerDetails(
  values: Record<string, string>,
  contacts: CustomerContact[]
): string | null {
  const result = customerDetailsSchema.safeParse({
    contacts,
    customerType: values.customerType,
  });
  return result.success ? null : result.error.issues[0].message;
}

export function customerContactSearchText(contacts: CustomerContact[] = []): string {
  return contacts
    .map((contact) => [contact.name, ...contact.phones.map((phone) => phone.number)].join(" "))
    .join(" ");
}

const phoneFormattingPattern = /\D/g;

/** The fields the customer search reads. A stored customer and a booking customer both supply them. */
export interface CustomerSearchFields {
  agencyName: string;
  /** Active contacts only, in stored order. */
  contacts: { name: string; phones: string[] }[];
  customerType: string;
  name: string;
}

export function matchesCustomerFields(customer: CustomerSearchFields, query: string): boolean {
  const phoneNumbers = customer.contacts.flatMap((contact) =>
    contact.phones.map((phone) => phone.replace(phoneFormattingPattern, ""))
  );
  const text = [
    customer.name,
    customer.agencyName,
    customer.customerType === "agent" ? "agent" : "individual",
    customer.contacts.map((contact) => [contact.name, ...contact.phones].join(" ")).join(" "),
    ...phoneNumbers,
  ]
    .join(" ")
    .toLocaleLowerCase();
  return searchTerms(query).every((term) => text.includes(term));
}
