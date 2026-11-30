import type { MasterRecord } from "@/lib/masters/master-data";
import type { Customer, CustomerInput } from "@/types/customer";

/** Server customer → the record shape the shared master UI edits. */
export function customerToMasterRecord(customer: Customer): MasterRecord {
  return {
    contacts: customer.contacts,
    id: customer.id,
    used: customer.usage.used,
    values: {
      agencyName: customer.agencyName,
      customerType: customer.customerType,
      name: customer.name,
    },
    version: customer.version,
  };
}

export function masterRecordToCustomerInput(
  record: MasterRecord,
  original?: MasterRecord
): CustomerInput {
  return {
    agencyName: record.values.agencyName,
    contacts: (record.contacts ?? []).map((contact) => ({
      isActive: contact.isActive,
      name: contact.name,
      phones: contact.phones.map((phone) => ({ number: phone.number })),
    })),
    customerType: record.values.customerType === "agent" ? "agent" : "direct",
    expectedVersion: original?.version ?? null,
    name: record.values.name,
  };
}
