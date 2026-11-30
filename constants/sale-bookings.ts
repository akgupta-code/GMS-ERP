export const SALES_WORKFLOW_SECTIONS = ["lots", "bookings", "sales"] as const;
export const BOOKING_STATUS_FILTERS = [
  "Booked",
  "Partially dispatched",
  "Awaiting approval",
  "Cancelled",
  "Dispatched",
] as const;
export const SALE_BOOKING_COLUMNS = [
  "Lots",
  "Total slabs",
  "Dispatched slabs",
  "Remaining slabs",
  "Allowance",
  "Avg. selling price",
];
export const BOOKING_FINANCIAL_COLUMNS = [
  "Avg. selling price",
  "Sale value",
  "Remaining value",
  "Dispatched value",
];
