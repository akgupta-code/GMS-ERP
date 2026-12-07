import type { Query, QueryClient, QueryKey } from "@tanstack/react-query";
import { blocksOverviewKeys } from "@/queries/blocks-overview/keys";
import { bookingCustomersKeys } from "@/queries/booking-customers/keys";
import { carrierKeys } from "@/queries/carriers/keys";
import { consumableKeys } from "@/queries/consumables/keys";
import { contractorKeys } from "@/queries/contractors/keys";
import { customerKeys } from "@/queries/customers/keys";
import { daybookKeys } from "@/queries/daybook/keys";
import { dressingKeys } from "@/queries/dressing/keys";
import { dressingMachineKeys } from "@/queries/dressing-machines/keys";
import { dressingOverviewKeys } from "@/queries/dressing-overview/keys";
import { inventoryOverviewKeys } from "@/queries/inventory-overview/keys";
import { lotsKeys } from "@/queries/lots/keys";
import { masterCountKeys } from "@/queries/master-counts/keys";
import { masterOptionKeys } from "@/queries/master-options/keys";
import { masterRateKeys } from "@/queries/master-rates/keys";
import { masterValueKeys } from "@/queries/master-values/keys";
import { processingKeys } from "@/queries/processing/keys";
import { processingLineKeys } from "@/queries/processing-lines/keys";
import { processingOverviewKeys } from "@/queries/processing-overview/keys";
import {
  blockFormKeys,
  blockPurchaseKeys,
  purchaseEditKeys,
  purchaseFormKeys,
} from "@/queries/purchases/keys";
import { quarryKeys } from "@/queries/quarries/keys";
import { receiptKeys, receivingFormKeys } from "@/queries/receipts/keys";
import { saleBookingsKeys } from "@/queries/sale-bookings/keys";
import { salesKeys } from "@/queries/sales/keys";
import { sawingKeys } from "@/queries/sawing/keys";
import { sawingMachineKeys } from "@/queries/sawing-machines/keys";
import { scrapKeys } from "@/queries/scrap/keys";
import { slabKeys } from "@/queries/slabs/keys";
import { stageCountKeys } from "@/queries/stage-counts/keys";
import { traceKeys } from "@/queries/trace/keys";
import { transportRateKeys } from "@/queries/transport-rates/keys";

/**
 * Every read a write can change. A read's key covers the open instances of it: the list prefix
 * also matches its paged tables, and a `details`/`formContexts` prefix matches every open sheet
 * or form. The figures come from the database read behind it; the tables are quoted beside each
 * entry where a dependency is not obvious.
 */
const READ_KEYS = {
  /** `get_block_form_context`: a block's purchase row, receipt line and derived status. */
  blockForm: (userId: string) => [blockFormKeys.contexts(userId)] as const,
  /** `query_block_purchases`: purchases, blocks, receipt lines, dressing, sawing, slabs. */
  blockPurchases: (userId: string) =>
    [
      blockPurchaseKeys.list(userId),
      blockPurchaseKeys.details(userId),
      blockPurchaseKeys.filterOptions(userId),
    ] as const,
  /** `get_blocks_overview`: purchases, receipt lines, dressing, sawing, carriers, quarries. */
  blocksOverview: (userId: string) => [blocksOverviewKeys.current(userId)] as const,
  /** `list_booking_customers`: the customer's own rows and usage. */
  bookingCustomers: (userId: string) => [bookingCustomersKeys.list(userId)] as const,
  /** `get_sale_booking_form_context`: booking rows, the draft's lots, their slabs, readiness. */
  bookingForms: (userId: string) =>
    [
      saleBookingsKeys.formContexts(userId),
      saleBookingsKeys.dispatchContexts(userId),
      saleBookingsKeys.lotCandidatesRoot(userId),
      saleBookingsKeys.lotSlabsAll(userId),
    ] as const,
  /** `query_sale_bookings`: bookings, their lots/slabs, dispatch rows, sales, the material chain. */
  bookings: (userId: string) =>
    [
      saleBookingsKeys.list(userId),
      saleBookingsKeys.details(userId),
      saleBookingsKeys.filterOptions(userId),
    ] as const,
  /** `get_sale_booking_totals`: the booking rows' booked and remaining areas. */
  bookingTotals: (userId: string) => [saleBookingsKeys.totals(userId)] as const,
  /** `list_carriers` and the paged `query_carriers` under its list prefix (both read transport rates). */
  carriers: (userId: string) => [carrierKeys.lists(userId)] as const,
  /** `list_consumables` and the paged `query_consumables` under its list prefix. */
  consumables: (userId: string) => [consumableKeys.lists(userId)] as const,
  /** `get_contractor_ledger`: lot admissions, dispatches, sales, rates and payments. */
  contractorLedger: (userId: string) => [contractorKeys.ledger(userId)] as const,
  /** `list_contractors`: the contractor list. */
  contractorList: (userId: string) => [contractorKeys.lists(userId)] as const,
  /** `list_customers` and the paged `query_customers` under its list prefix. */
  customers: (userId: string) => [customerKeys.lists(userId)] as const,
  /** `daybook_attention_counts`: the administrator's three attention counts. */
  daybookAttention: (userId: string) => [daybookKeys.attentionCounts(userId)] as const,
  /** `get_daybook_entry`: every open entry sheet. */
  daybookDetails: (userId: string) => [daybookKeys.details(userId)] as const,
  /** `query_daybook_feed`: every open pending feed. */
  daybookFeed: (userId: string) => [daybookKeys.feed(userId)] as const,
  /** `daybook_filter_options`: the type and author choices of the feed and History. */
  daybookFilterOptions: (userId: string) => [daybookKeys.filterOptions(userId)] as const,
  /** `get_daybook_form_context`: the active entry types. Only a refused save takes them again. */
  daybookFormContext: (userId: string) => [daybookKeys.formContext(userId)] as const,
  /** `query_daybook_history`: every open History feed, and the done total that enables Clear history. */
  daybookHistory: (userId: string) =>
    [daybookKeys.history(userId), daybookKeys.historyTotal(userId)] as const,
  /** `query_dressing_entries`: entries, cuts, pieces, purchases, blocks, receipt lines, machines. */
  dressing: (userId: string) =>
    [
      dressingKeys.list(userId),
      dressingKeys.details(userId),
      dressingKeys.filterOptions(userId),
    ] as const,
  /** `get_dressing_form_context`: candidates, the piece's chain, receipt lines and sawing jobs. */
  dressingForms: (userId: string) => [dressingKeys.formContexts(userId)] as const,
  /** `list_dressing_machines` and the paged `query_dressing_machines` under its list prefix. */
  dressingMachines: (userId: string) => [dressingMachineKeys.lists(userId)] as const,
  /** `get_dressing_overview`: receipts and dressing stock per quarry, sawing consumption. */
  dressingOverview: (userId: string) => [dressingOverviewKeys.current(userId)] as const,
  /** `dressing_candidates` and `dressing_candidate_detail`: the form's source picker and pick. */
  dressingPickers: (userId: string) => [dressingKeys.picker(userId)] as const,
  /** `get_inventory_overview`: polished slabs' status, stage and reservations, unquoted lots. */
  inventoryOverview: (userId: string) => [inventoryOverviewKeys.current(userId)] as const,
  /** `lot_form_context`, `lot_transfer_context`: the lot's whole chain. */
  lotForms: (userId: string) =>
    [lotsKeys.formContexts(userId), lotsKeys.transferContexts(userId)] as const,
  /** `list_lot_images_for`: one lot's image bodies, under every lot's key. */
  lotImages: (userId: string) => [lotsKeys.images(userId)] as const,
  /**
   * `lot_piece_candidates`, `lot_piece_slabs` and `lot_destination_options`: the lot form pickers'
   * pages, one picked piece's rows and the destination list.
   */
  lotPickers: (userId: string) =>
    [lotsKeys.picker(userId), lotsKeys.destinationsRoot(userId)] as const,
  /** `query_lots`: lots, members, slab measurements and status, reservations, scrap. */
  lots: (userId: string) =>
    [lotsKeys.list(userId), lotsKeys.details(userId), lotsKeys.filterOptions(userId)] as const,
  /** `master_category_counts`: the `/masters` directory's per-category counts. */
  masterCounts: (userId: string) => [masterCountKeys.list(userId)] as const,
  /** `list_master_options`: quarries, colours, carriers, machines and transport pairs. */
  masterOptions: (userId: string) => [masterOptionKeys.list(userId)] as const,
  /** `master_rate_history` and `master_rate_change_history`: every master's dated rows and changes. */
  masterRateHistory: (userId: string) => [masterRateKeys.histories(userId)] as const,
  /** `master_rate_schedules`: the dated rows the entry previews read. */
  masterRateSchedules: (userId: string) => [masterRateKeys.schedules(userId)] as const,
  /** The draft's own master values: quarry colours, a delivery pair and picked row rates. */
  masterValues: (userId: string) =>
    [
      masterValueKeys.quarryColoursRoot(userId),
      masterValueKeys.deliveryCharges(userId),
      masterValueKeys.ratesRoot(userId),
    ] as const,
  /** `query_processing_entries`: entries, their lines and slabs, scrap outcomes, the chain. */
  processing: (userId: string) =>
    [
      processingKeys.list(userId),
      processingKeys.details(userId),
      processingKeys.filterOptions(userId),
    ] as const,
  /** `processing_candidates` and one piece's slabs: the form's piece picker pages and rows. */
  processingCandidates: (userId: string) => [processingKeys.picker(userId)] as const,
  /** `get_processing_form`: the next reference and the edited entry's own rows. */
  processingForms: (userId: string) => [processingKeys.formContexts(userId)] as const,
  /** `list_processing_lines` and the paged `query_processing_lines` under its list prefix. */
  processingLines: (userId: string) => [processingLineKeys.lists(userId)] as const,
  /** `get_processing_overview`: recent entries, the pending stage queue and consumables. */
  processingOverview: (userId: string) => [processingOverviewKeys.current(userId)] as const,
  /** `get_purchase_edit`: a purchase with every block and its prices, for the edit form. */
  purchaseEdit: (userId: string) => [purchaseEditKeys.contexts(userId)] as const,
  /** `get_purchase_form_context`: the next `PUR-n` and per-quarry block serials. */
  purchaseForm: (userId: string) => [purchaseFormKeys.current(userId)] as const,
  /** `list_quarries` and the paged `query_quarries` under its list prefix. */
  quarries: (userId: string) => [quarryKeys.lists(userId)] as const,
  /** `query_receipts`: receipts, receipt lines, purchases, carriers, quarries, transport rates. */
  receipts: (userId: string) =>
    [
      receiptKeys.list(userId),
      receiptKeys.details(userId),
      receiptKeys.filterOptions(userId),
    ] as const,
  /** `receiving_block_candidates`: the form's block picker pages per chosen quarry. */
  receivingCandidates: (userId: string) => [receivingFormKeys.picker(userId)] as const,
  /** `get_receiving_form_context`: the receipt's own blocks and each block's derived status. */
  receivingForm: (userId: string) => [receivingFormKeys.contexts(userId)] as const,
  /** `sale_cost_notes`: every open sale sheet's cost at sale and now. */
  saleCostNotes: (userId: string) => [masterRateKeys.saleCostNotes(userId)] as const,
  /** `query_sales`: sales, dispatches, sold slab rows, lots, customers and the material chain. */
  sales: (userId: string) =>
    [salesKeys.list(userId), salesKeys.details(userId), salesKeys.filterOptions(userId)] as const,
  /** `query_sawing_jobs`: jobs, ranges, slabs, pieces, purchases, blocks, machines. */
  sawing: (userId: string) =>
    [
      sawingKeys.list(userId),
      sawingKeys.details(userId),
      sawingKeys.filterOptions(userId),
    ] as const,
  /** `get_sawing_form_context`: the edited job's own block, its row and the next reference. */
  sawingForms: (userId: string) => [sawingKeys.formContexts(userId)] as const,
  /** `list_sawing_machines` and the paged `query_sawing_machines` under its list prefix. */
  sawingMachines: (userId: string) => [sawingMachineKeys.lists(userId)] as const,
  /** `sawing_piece_candidates` and `sawing_piece_source`: the form's piece picker and pick. */
  sawingPickers: (userId: string) => [sawingKeys.picker(userId)] as const,
  /** `query_scrap_history`, `query_scrap_stock`, `scrap_filter_options`. */
  scrap: (userId: string) =>
    [scrapKeys.history(userId), scrapKeys.stock(userId), scrapKeys.filterOptions(userId)] as const,
  /** `get_slab_scrap_pieces`, `get_slab_scrap_piece_slabs`: the slab's status and availability. */
  scrapCandidates: (userId: string) => [scrapKeys.candidates(userId)] as const,
  /** `scrap_cost_not_recovered`: the administrator's lost cost on every open scrap row or sheet. */
  scrapCostNotRecovered: (userId: string) => [scrapKeys.costNotRecovered(userId)] as const,
  /** `get_slab_form_context`: the slab's source job and piece, the save's write target. */
  slabForms: (userId: string) => [slabKeys.formContexts(userId)] as const,
  /** `query_slabs`: the register's rows, their stage, status, cost and reservations. */
  slabs: (userId: string) =>
    [slabKeys.list(userId), slabKeys.details(userId), slabKeys.filterOptions(userId)] as const,
  /** `get_stage_counts`: every stage's pending count. */
  stageCounts: (userId: string) => [stageCountKeys.current(userId)] as const,
  /** `get_record_trace` and `get_quarry_flow`: every trace for the member. */
  trace: (userId: string) => [traceKeys.records(userId), traceKeys.quarries(userId)] as const,
  /** `list_transport_rates` and the paged `query_transport_rates` under its list prefix. */
  transportRates: (userId: string) => [transportRateKeys.lists(userId)] as const,
} satisfies Record<string, (userId: string) => readonly QueryKey[]>;

type ReadName = keyof typeof READ_KEYS;

/**
 * The write kinds the factory and master mutations start. A dispatch is one write because it
 * turns slabs into a sale; a dispatch request is separate because it changes no stock.
 */
export type WriteKind =
  | "booking"
  | "bookingDelete"
  | "carrier"
  | "consumable"
  | "contractor"
  | "contractorPayment"
  | "customer"
  | "daybookClearHistory"
  | "daybookCreate"
  | "daybookDelete"
  | "daybookDone"
  | "daybookEdit"
  | "daybookNote"
  | "daybookReopen"
  | "daybookView"
  | "dispatch"
  | "dispatchRequest"
  | "dressing"
  | "dressingMachine"
  | "lot"
  | "lotSlabs"
  | "masterRate"
  | "processing"
  | "processingLine"
  | "purchase"
  | "quarry"
  | "receipt"
  | "sawing"
  | "sawingMachine"
  | "scrap"
  | "scrapDelete"
  | "slab"
  | "transportRate";

/**
 * Per write kind, the reads it can change — the one place to review or change the refresh
 * behaviour. Each entry follows the database read and write paths: a read is listed when the
 * write touches a table (or a derived status/stage/reservation helper) the read computes from.
 */
const WRITE_READS = {
  /** A saved selection reserves or releases slabs; a cancel releases the remaining ones. */
  booking: [
    "trace",
    "stageCounts",
    "inventoryOverview",
    "bookings",
    "bookingForms",
    "bookingTotals",
    "lots",
    "lotForms",
    "lotPickers",
    "slabs",
    "scrapCandidates",
    "customers",
    "bookingCustomers",
  ],
  /**
   * A delete releases the booking's reservations, so its lots and slabs return to Available, and lifts the
   * customer's lock when it was their last booking. A booking with a sale is never deleted, so the sales
   * reads only lose nothing; they are listed because the delete is refused by them.
   */
  bookingDelete: [
    "trace",
    "stageCounts",
    "inventoryOverview",
    "bookings",
    "bookingForms",
    "bookingTotals",
    "bookingCustomers",
    "customers",
    "sales",
    "lots",
    "lotForms",
    "lotPickers",
    "slabs",
    "scrapCandidates",
  ],
  /** A carrier's name and pairs travel in receipts, the block form context and the overview. */
  carrier: [
    "scrapCostNotRecovered",
    "trace",
    "carriers",
    "masterOptions",
    "masterCounts",
    "blocksOverview",
    "receipts",
    "receivingForm",
    "receivingCandidates",
    "blockForm",
  ],
  /** A consumable's name and rate are shown by processing rows, the overview and the form. */
  consumable: [
    "scrapCostNotRecovered",
    "consumables",
    "masterOptions",
    "masterValues",
    "masterCounts",
    "processing",
    "processingForms",
    "processingCandidates",
    "processingOverview",
  ],
  /** A contractor's name, rate and phone feed the list and the ledger. */
  contractor: ["contractorList", "contractorLedger", "masterCounts"],
  contractorPayment: ["contractorList", "contractorLedger"],
  /** A customer's name and usage appear in the booking and sale rows and their forms. */
  customer: [
    "trace",
    "customers",
    "masterOptions",
    "masterCounts",
    "bookingCustomers",
    "bookings",
    "bookingForms",
    "sales",
  ],
  /** Clear history deletes done entries: History, their open sheets and the filter choices refresh. */
  daybookClearHistory: [
    "daybookFeed",
    "daybookHistory",
    "daybookDetails",
    "daybookAttention",
    "daybookFilterOptions",
  ],
  /**
   * A new entry joins the pending feed, raises the day book count and the attention counts, and may
   * add an author to the filter choices.
   */
  daybookCreate: ["daybookFeed", "daybookAttention", "daybookFilterOptions", "stageCounts"],
  /** A deleted entry leaves the feed or History, its open sheet, and the count when it was pending. */
  daybookDelete: [
    "daybookFeed",
    "daybookHistory",
    "daybookDetails",
    "daybookAttention",
    "daybookFilterOptions",
    "stageCounts",
  ],
  /** A done entry leaves the feed, joins History and lowers the count and the attention counts. */
  daybookDone: [
    "daybookFeed",
    "daybookHistory",
    "daybookDetails",
    "daybookAttention",
    "daybookFilterOptions",
    "stageCounts",
  ],
  /** An edit changes a pending entry's row, its changed flags, its open sheet and the attention counts. It never notifies. */
  daybookEdit: ["daybookFeed", "daybookDetails", "daybookAttention"],
  /** A note is visible to administrators on the feed, History and the sheet. */
  daybookNote: ["daybookFeed", "daybookHistory", "daybookDetails"],
  /** A reopened entry returns to the feed, leaves History and raises the count and the attention counts. */
  daybookReopen: [
    "daybookFeed",
    "daybookHistory",
    "daybookDetails",
    "daybookAttention",
    "daybookFilterOptions",
    "stageCounts",
  ],
  /**
   * A view moves the changed-after-view and not-viewed flags. The rows, History and the open detail
   * take those flags from the view's result (`use-record-daybook-view.ts`); only the counts are read again.
   */
  daybookView: ["daybookAttention"],
  /**
   * A load writes the dispatch rows and the sale, turns the slabs `Sold` and every named lot
   * `Sold`, and changes the booking's remaining area.
   */
  dispatch: [
    "trace",
    "stageCounts",
    "contractorLedger",
    "bookings",
    "bookingForms",
    "bookingTotals",
    "sales",
    "lots",
    "lotForms",
    "lotPickers",
    "slabs",
    "processingForms",
    "processingCandidates",
    "scrapCandidates",
    "blockPurchases",
    "blockForm",
    "receivingForm",
    "receivingCandidates",
    "customers",
    "bookingCustomers",
  ],
  /** Only the pending request changes: no stock, no totals, no stage count. */
  dispatchRequest: ["bookings", "bookingForms"],
  /**
   * Dressing consumes a block and creates pieces. It moves the block's status, the overviews and
   * the pickers that offer the new pieces; it creates no slabs, so the stage tables stay put.
   */
  dressing: [
    "scrapCostNotRecovered",
    "trace",
    "stageCounts",
    "blocksOverview",
    "dressingOverview",
    "dressing",
    "dressingForms",
    "dressingPickers",
    "sawingForms",
    "sawingPickers",
    "lotForms",
    "lotPickers",
    "blockPurchases",
    "blockForm",
    "receivingForm",
    "receivingCandidates",
  ],
  /** A machine's name is joined into dressing rows, options and the picker. */
  dressingMachine: [
    "scrapCostNotRecovered",
    "dressingMachines",
    "masterOptions",
    "masterValues",
    "masterCounts",
    "dressing",
    "dressingForms",
    "dressingPickers",
  ],
  /**
   * A lot write sets slab membership, the quoted price and the images. A lot delete also releases its
   * members to Processing, drops their admissions from the contractor ledger, and changes the flags of
   * the processing entries and sawing jobs that waited on the lot, so those reads and the contractor
   * list refresh too.
   */
  lot: [
    "trace",
    "stageCounts",
    "inventoryOverview",
    "processingOverview",
    "processing",
    "contractorList",
    "contractorLedger",
    "lots",
    "lotImages",
    "lotForms",
    "lotPickers",
    "slabs",
    "sawing",
    "processingForms",
    "processingCandidates",
    "bookings",
    "bookingForms",
    "scrapCandidates",
    "sales",
    "blockPurchases",
    "blockForm",
    "receivingForm",
    "receivingCandidates",
  ],
  /** Adding or moving slabs changes membership and status; the image bodies stay as they are. */
  lotSlabs: [
    "trace",
    "stageCounts",
    "inventoryOverview",
    "processingOverview",
    "contractorLedger",
    "lots",
    "lotForms",
    "lotPickers",
    "slabs",
    "processingForms",
    "processingCandidates",
    "bookings",
    "bookingForms",
    "scrapCandidates",
    "sales",
    "blockPurchases",
    "blockForm",
    "receivingForm",
    "receivingCandidates",
  ],
  /**
   * A rate change (apply) reprices the entries of one master's window, so each entry's saved rate,
   * the sold slabs' derived costs, and the reads that show them refresh. One write kind covers all
   * four masters, so every master's list is listed.
   */
  masterRate: [
    "scrapCostNotRecovered",
    "trace",
    "dressingMachines",
    "sawingMachines",
    "consumables",
    "transportRates",
    "carriers",
    "masterValues",
    "masterRateHistory",
    "masterRateSchedules",
    "dressing",
    "dressingForms",
    "dressingPickers",
    "dressingOverview",
    "blocksOverview",
    "sawing",
    "sawingForms",
    "sawingPickers",
    "slabs",
    "slabForms",
    "inventoryOverview",
    "processing",
    "processingForms",
    "processingCandidates",
    "processingOverview",
    "lots",
    "lotForms",
    "lotPickers",
    "receipts",
    "receivingForm",
    "receivingCandidates",
    "blockPurchases",
    "blockForm",
    "scrapCandidates",
    "sales",
    "saleCostNotes",
  ],
  /**
   * A processing entry moves each slab's stage, may scrap slabs and reallocates their cost. The
   * booking form's readiness is listed because dispatch waits on the stage the entry advances. The
   * sawing reads are listed because a sawing job's delete flag and per-slab cost depend on it.
   */
  processing: [
    "scrapCostNotRecovered",
    "trace",
    "stageCounts",
    "processingOverview",
    "inventoryOverview",
    "processing",
    "processingForms",
    "processingCandidates",
    "slabs",
    "lots",
    "lotForms",
    "lotPickers",
    "scrap",
    "scrapCandidates",
    "bookingForms",
    "sawing",
  ],
  /** A line's name is joined into processing rows, options and the form. */
  processingLine: [
    "scrapCostNotRecovered",
    "processingLines",
    "masterOptions",
    "masterValues",
    "masterCounts",
    "processing",
    "processingForms",
    "processingCandidates",
  ],
  /** A purchase edit changes the batch's colour, quarry, pricing method, price and quantity the chain displays. */
  purchase: [
    "scrapCostNotRecovered",
    "trace",
    "stageCounts",
    "blocksOverview",
    "dressingOverview",
    "receipts",
    "receivingForm",
    "receivingCandidates",
    "dressing",
    "dressingForms",
    "dressingPickers",
    "sawing",
    "sawingForms",
    "sawingPickers",
    "slabs",
    "processing",
    "processingForms",
    "processingCandidates",
    "lots",
    "lotForms",
    "lotPickers",
    "blockPurchases",
    "purchaseForm",
    "purchaseEdit",
    "blockForm",
    "bookings",
    "bookingForms",
    "sales",
  ],
  /** Quarries and colours are joined into every factory row and its filter options. */
  quarry: [
    "trace",
    "quarries",
    "masterOptions",
    "masterValues",
    "blocksOverview",
    "dressingOverview",
    "receipts",
    "receivingForm",
    "receivingCandidates",
    "dressing",
    "dressingForms",
    "dressingPickers",
    "sawing",
    "sawingForms",
    "sawingPickers",
    "slabs",
    "processing",
    "processingForms",
    "processingCandidates",
    "lots",
    "lotForms",
    "lotPickers",
    "purchaseForm",
    "blockPurchases",
    "blockForm",
    "bookings",
    "bookingForms",
    "sales",
    "masterCounts",
  ],
  /** Receiving measures a block: the receipt, the block's status and the dressing stock move. */
  receipt: [
    "scrapCostNotRecovered",
    "trace",
    "stageCounts",
    "blocksOverview",
    "dressingOverview",
    "receipts",
    "receivingForm",
    "receivingCandidates",
    "dressing",
    "dressingForms",
    "dressingPickers",
    "blockPurchases",
    "blockForm",
    "lotForms",
    "lotPickers",
  ],
  /** A sawing job creates slabs: the register, the overviews and every picker follow. */
  sawing: [
    "scrapCostNotRecovered",
    "trace",
    "stageCounts",
    "blocksOverview",
    "dressingOverview",
    "processingOverview",
    "inventoryOverview",
    "sawing",
    "sawingForms",
    "sawingPickers",
    "slabs",
    "slabForms",
    "processingForms",
    "processingCandidates",
    "scrapCandidates",
    "lotForms",
    "lotPickers",
    "blockPurchases",
    "blockForm",
    "receivingForm",
    "receivingCandidates",
    "bookingForms",
  ],
  /** A machine's name and rate are joined into sawing rows, options and the form. */
  sawingMachine: [
    "scrapCostNotRecovered",
    "sawingMachines",
    "masterOptions",
    "masterValues",
    "masterCounts",
    "sawing",
    "sawingForms",
    "sawingPickers",
  ],
  /** Scrap is terminal: the slab, its lot, its block, its sale eligibility and the ledger move. */
  scrap: [
    "scrapCostNotRecovered",
    "trace",
    "stageCounts",
    "processingOverview",
    "inventoryOverview",
    "scrap",
    "scrapCandidates",
    "slabs",
    "processing",
    "processingForms",
    "processingCandidates",
    "lots",
    "lotForms",
    "lotPickers",
    "bookings",
    "bookingForms",
    "blockPurchases",
    "blockForm",
    "receivingForm",
    "receivingCandidates",
  ],
  /**
   * The latest scrap entry is deleted: its donors return to their stage and its recipients get their cost back,
   * so the scrap reads, the slab and processing reads that show them, and the sawing rows that show each slab's cost.
   */
  scrapDelete: [
    "scrapCostNotRecovered",
    "trace",
    "stageCounts",
    "processingOverview",
    "inventoryOverview",
    "scrap",
    "scrapCandidates",
    "slabs",
    "sawing",
    "processing",
    "processingForms",
    "processingCandidates",
    "lots",
    "lotForms",
    "lotPickers",
    "bookings",
    "bookingForms",
    "blockPurchases",
    "blockForm",
    "receivingForm",
    "receivingCandidates",
  ],
  /**
   * A slab measurement feeds the register, the sawing cells, the lot sums and the processing
   * costs. Lot areas (and therefore the contractor ledger) are frozen at admission, and sold and
   * scrapped slabs are frozen, so sale rows keep their stored values.
   */
  slab: [
    "scrapCostNotRecovered",
    "trace",
    "processingOverview",
    "inventoryOverview",
    "sawing",
    "slabs",
    "slabForms",
    "processing",
    "processingForms",
    "processingCandidates",
    "lots",
    "bookingForms",
  ],
  /** A rate change moves the overview's transport table and the pairs the master options offer. */
  transportRate: [
    "scrapCostNotRecovered",
    "transportRates",
    "carriers",
    "quarries",
    "masterOptions",
    "masterValues",
    "masterCounts",
    "blocksOverview",
    "receipts",
  ],
} satisfies Record<WriteKind, readonly ReadName[]>;

/**
 * Reads whose cached rows a form acts on, not just shows. A processing save can leave the overview
 * covering the form (so it is not "active"), and its pending cards then open a new entry with the
 * stage and slabs they were read with; if those are the pre-save rows, the form opens on a stage the
 * save already emptied. These reads are refetched even while unmounted, before the save resolves.
 */
const REFETCH_READS: Partial<Record<WriteKind, readonly ReadName[]>> = {
  processing: ["processingOverview"],
};

/**
 * Reads a refused write takes again, and only then. The server answers an unknown or inactive
 * entry type with the same 400 as its other validation refusals, so every 400 from a day book save
 * takes the entry types again. Successful writes never read these.
 */
const REFUSAL_READS: Partial<Record<WriteKind, readonly ReadName[]>> = {
  daybookCreate: ["daybookFormContext"],
  daybookEdit: ["daybookFormContext"],
};

/** Whether a cached read is exactly the key given. */
function isSameReadKey(query: Query, key: QueryKey): boolean {
  return JSON.stringify(query.queryKey) === JSON.stringify(key);
}

/**
 * Invalidate the reads `write` can change. The default `refetchType` (`"active"`) is kept, so a
 * page or sheet that is not on screen is marked stale and read again when it opens; the reads in
 * `REFETCH_READS` are read again at once even when no page holds them.
 *
 * `removedDetail` is the details-sheet key of the record a delete just removed. That sheet is still
 * open while the refresh runs, so its read is marked stale but not read again: the record is gone and
 * the read would answer 404. The sheet closes once the delete resolves.
 */
export async function invalidateWrite(
  queryClient: QueryClient,
  write: WriteKind,
  userId: string,
  removedDetail?: QueryKey
): Promise<void> {
  const refetch = new Set<ReadName>(REFETCH_READS[write] ?? []);
  const keys = WRITE_READS[write].flatMap<{ queryKey: QueryKey; refetchType: "active" | "all" }>(
    (read) => {
      const refetchType = refetch.has(read) ? "all" : "active";
      return READ_KEYS[read](userId).map((queryKey) => ({ queryKey, refetchType }));
    }
  );
  const predicate = removedDetail
    ? (query: Query) => !isSameReadKey(query, removedDetail)
    : undefined;
  await Promise.all(
    keys.map(({ queryKey, refetchType }) =>
      queryClient.invalidateQueries({ predicate, queryKey, refetchType })
    )
  );
  if (removedDetail) {
    await queryClient.invalidateQueries({ queryKey: removedDetail, refetchType: "none" });
  }
}

/**
 * Take again the reads a refused `write` can leave stale (`REFUSAL_READS`). A write with none does
 * nothing, so callers may run it for any refusal.
 */
export async function invalidateRefusal(
  queryClient: QueryClient,
  write: WriteKind,
  userId: string
): Promise<void> {
  const reads = REFUSAL_READS[write] ?? [];
  await Promise.all(
    reads.flatMap((read) =>
      READ_KEYS[read](userId).map((queryKey) => queryClient.invalidateQueries({ queryKey }))
    )
  );
}
