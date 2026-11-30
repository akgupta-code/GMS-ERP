import { BOOKING_STATUS_FILTERS } from "@/constants/sale-bookings";
import { sectionConfig } from "@/lib/factory/data";

export const RECORD_SECTION_CONFIG = {
  ...sectionConfig,
  bookings: {
    dateLabel: "Booked on",
    description:
      "Reserve selected slabs and record sale measurements. Other slabs in the same lot stay available.",
    idLabel: "Booking reference",
    label: "Sale Bookings",
    partyLabel: "Customer",
    quantityLabel: "Slabs",
    quantitySingular: "slab",
    relatedLabel: "Lots",
    singular: "Sale booking",
    statuses: BOOKING_STATUS_FILTERS,
  },
  dispatches: {
    dateLabel: "Last dispatch",
    description:
      "Dispatch any remaining booked slabs. Each collection records its own sale amount.",
    idLabel: "Booking reference",
    label: "Dispatches",
    partyLabel: "Customer",
    quantityLabel: "Slabs",
    quantitySingular: "slab",
    relatedLabel: "Lots",
    singular: "Dispatch",
    statuses: BOOKING_STATUS_FILTERS,
  },
} as const;
