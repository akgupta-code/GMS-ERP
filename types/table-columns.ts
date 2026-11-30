export interface TableColumn {
  id: string;
  index: number;
  label: string;
  lock?: "start" | "end";
  role?: "group" | "selection";
}

export interface TableColumnPreferences {
  hidden: string[];
  order: string[];
}
