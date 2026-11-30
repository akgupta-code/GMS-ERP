export interface OperationSummaryGroup {
  prominent?: string;
  rows: [string, string, string?][];
  title: string;
}

export interface OperationSummaryGroupDefinition {
  labels: string[];
  prominent?: string;
  title: string;
}
