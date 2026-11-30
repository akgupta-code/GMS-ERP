export interface SlabScrapItem {
  area: number;
  colour: string;
  lotId?: string;
  processingIds: string[];
  quarry: string;
  recipientIds: string[];
  slabId: string;
  stage: string;
}

export interface SlabScrapEntry {
  createdAt: string;
  createdByRole: "admin" | "employee";
  id: string;
  items: SlabScrapItem[];
  processingId?: string;
  reason: string;
}

export interface SlabScrapInput {
  reason: string;
  selectedIds: string[];
}
