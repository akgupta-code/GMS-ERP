import type { FormEvent } from "react";
import type { PageSize } from "@/lib/factory/data";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import type { MasterData, MasterRecord } from "@/lib/masters/master-data";
import type { TableSort } from "@/utils/table-sort";

export interface MasterTableInput {
  data: MasterData;
  /** The table renders its own placeholder body while its category list loads. */
  loadError?: string | null;
  loading?: boolean;
  onDelete: (record: MasterRecord) => void;
  onEdit: (record: MasterRecord) => void;
  onJumpToPage: (event: FormEvent<HTMLFormElement>) => void;
  onNextPage: () => void;
  onPageSizeChange: (pageSize: PageSize | null) => void;
  onPreviousPage: () => void;
  /** Retry for a table that reads its own page; omitted where the category list is the read. */
  onRetry?: () => void;
  onToggleSort: (key: string) => void;
  page: number;
  pageSize: PageSize;
  pages: number;
  query: string;
  recordCount: number;
  records: FactoryRecords;
  search: string;
  sort: TableSort | null;
  start: number;
  visible: MasterRecord[];
}
