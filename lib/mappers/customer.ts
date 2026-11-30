import type { Customer } from "@/types/customer";

/** One flat `list_customers()` row: a phone, or a contact/customer row with null children. */
export interface CustomerRow {
  agency_name: string;
  contact_id: string | null;
  contact_is_active: boolean | null;
  contact_name: string | null;
  contact_position: number | null;
  customer_id: string;
  customer_type: "direct" | "agent";
  name: string;
  phone_id: string | null;
  phone_number: string | null;
  phone_position: number | null;
  used: boolean;
  version: number;
}

/**
 * Groups the ordered flat rows into the customer/contact/phone shape. Rows
 * arrive ordered by customer creation, contact position, then phone position, so the
 * arrays keep exactly that order.
 */
export function mapCustomerRows(rows: CustomerRow[]): Customer[] {
  const customers: Customer[] = [];
  for (const row of rows) {
    const lastCustomer = customers.at(-1);
    const customer =
      lastCustomer && lastCustomer.id === row.customer_id ? lastCustomer : createCustomer(row);
    if (customer !== lastCustomer) {
      customers.push(customer);
    }
    if (row.contact_id === null || row.contact_name === null) {
      continue;
    }
    const lastContact = customer.contacts.at(-1);
    const contact =
      lastContact && lastContact.id === row.contact_id ? lastContact : addContact(customer, row);
    if (row.phone_id !== null && row.phone_number !== null) {
      contact.phones.push({ id: row.phone_id, number: row.phone_number });
    }
  }
  return customers;
}

function createCustomer(row: CustomerRow): Customer {
  return {
    agencyName: row.agency_name,
    contacts: [],
    customerType: row.customer_type,
    id: row.customer_id,
    name: row.name,
    usage: { used: row.used },
    version: row.version,
  };
}

function addContact(customer: Customer, row: CustomerRow) {
  const contact = {
    id: row.contact_id ?? "",
    isActive: row.contact_is_active ?? true,
    name: row.contact_name ?? "",
    phones: [],
  };
  customer.contacts.push(contact);
  return contact;
}
