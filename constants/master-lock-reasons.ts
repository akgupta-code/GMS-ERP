/** Why a locked master field can't change, shown under it. Keys mirror the field keys. */
export const MASTER_LOCK_REASONS = {
  carriers: {
    name: "Receipts or transport rates use this carrier, so its name can't change.",
  },
  contractors: {
    rateFinalized: "Finalized production covers this rate, so it can't change.",
    startDate: "Fixed once saved.",
  },
  customers: {
    name: "Bookings or sales use this customer, so the name can't change. Contacts can still be edited.",
  },
  dressing: {
    name: "Used by dressing entries, so the name can't change. You can still update the cost.",
  },
  processing: {
    name: "Used by processing entries, so the name can't change.",
  },
  quarries: {
    abbreviation: "Blocks or transport rates use this quarry, so its block code can't change.",
    colour: "This colour is used by purchases, so it can't be renamed or removed.",
    name: "Blocks or transport rates use this quarry, so its name can't change.",
    openingBlockNumber:
      "Blocks already use this quarry's numbering, so its starting block number can't change.",
  },
  sawing: {
    name: "Used by sawing jobs, so the name can't change. You can still update the cost.",
  },
  stock: {
    name: "Used by processing entries, so the name can't change. You can still update the cost.",
    type: "Used by processing entries, so the type can't change.",
  },
  transport: {
    carrierId:
      "Receipts use this carrier and quarry, so the carrier can't change. You can still update the delivery charge.",
    quarryId:
      "Receipts use this carrier and quarry, so the quarry can't change. You can still update the delivery charge.",
  },
} as const;
