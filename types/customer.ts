import type { PageSize } from "@/lib/factory/data";
import type { CustomerContact } from "@/lib/masters/customers";

type CustomerType = "direct" | "agent";

interface CustomerUsage {
  /**
   * True when a booking or a sale references this customer. Bookings and sales are not
   * integrated yet, so the API reports false until they are.
   */
  used: boolean;
}

export interface Customer {
  agencyName: string;
  contacts: CustomerContact[];
  customerType: CustomerType;
  id: string;
  name: string;
  usage: CustomerUsage;
  version: number;
}

/** One page of the customer master table: the customer's fields and the settled total. */
export interface CustomerTablePage {
  rows: Customer[];
  /** Every customer matching the search, across all pages. */
  total: number;
}

export interface CustomerTableParams {
  dir: "asc" | "desc" | null;
  page: number;
  pageSize: PageSize;
  q: string;
  /** The table's sortable columns: the name, the Agent/Individual type and the agency. */
  sort: "name" | "customerType" | "agencyName" | null;
}

export type { CustomerInput } from "@/lib/validations/customer";
