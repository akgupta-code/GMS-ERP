import type { MouseEvent } from "react";
import type { FactoryRecord, PageSize } from "@/lib/factory/data";
import type { PurchaseRecordGroup } from "@/lib/factory/purchase-record-groups";
import type { RecordSection } from "@/lib/factory/record-sections";
import type { OperationalFilters, RecordFacetDefinition } from "@/types/record-filters";

export interface TableFilters extends OperationalFilters {
  page: number;
  pageSize?: PageSize;
  search: string;
  status: string;
}

export interface RecordTableSelectFilter {
  defaultValue: string;
  items: { label: string; value: string }[];
  label: string;
}

export interface RecordTableGroup {
  id: string;
  label: string;
  records: FactoryRecord[];
}

export interface RecordTableInput {
  embedded?: boolean;
  filters: TableFilters;
  onDispatch?: (record: FactoryRecord) => void;
  onEdit: (record: FactoryRecord) => void;
  onFiltersChange: (filters: TableFilters) => void;
  onNewBlock: () => void;
  onScrap?: () => void;
  onSelect: (record: FactoryRecord) => void;
  onStartMeasurement?: (record: FactoryRecord) => void;
  pendingCount: number;
  section: RecordSection;
  selectedId: string | null;
}

/** The labels and statuses the controls paint, taken from a record section or given directly. */
export interface RecordTableControlsConfig {
  dateLabel?: string;
  label: string;
  statuses?: readonly string[];
}

/** What `RecordTableControls` reads from the table surface it paints. */
export interface RecordTableControlsState {
  activeFilterCount: number;
  changeFilters: (filters: TableFilters) => void;
  clearFilters: () => void;
  config: RecordTableControlsConfig;
  facetDefinitions: RecordFacetDefinition[];
  /** The filters the handlers below act on: the controls' values and handlers come from one state. */
  filters: TableFilters;
  focusedPurchaseId?: string | null;
  handleSearch: (value: string) => void;
  /** The phone list resolves a row by its `data-record`; omitted where no phone list renders. */
  handleSelect?: (event: MouseEvent<HTMLElement>) => void;
  handleStatus: (value: string | null) => void;
  hasActiveFilters: boolean;
  nextPage: () => void;
  page: number;
  pages: number;
  previousPage: () => void;
  purchaseGroups?: PurchaseRecordGroup[];
  /** Records matching the filters, not only the visible page. */
  recordCount: number;
  start: number;
  status: string;
  statusItems: { label: string; value: string }[];
  togglePurchaseFocus?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** The page's records for the phone list; omitted where no phone list renders. */
  visible?: FactoryRecord[];
  /** The page's row count, when the phone list renders fewer records than the page returned. */
  visibleCount?: number;
}

/** What `RecordTableControls` reads from the surface that owns it. */
export interface RecordTableControlsInput {
  embedded?: boolean;
  /** The phone list's own read state, when the table reads its page separately from the provider. */
  listLoading?: boolean;
  loadError?: string | null;
  loading?: boolean;
  onDispatch?: (record: FactoryRecord) => void;
  onNewBlock?: () => void;
  /** Retry for the phone list's failure, when the table renders its own load failure. */
  onRetry?: () => void;
  onScrap?: () => void;
  onSelect?: (record: FactoryRecord) => void;
  pendingCount?: number;
  /** The record section the controls act on; omitted where the table is not a section. */
  section?: RecordSection;
  selectedId?: string | null;
}
