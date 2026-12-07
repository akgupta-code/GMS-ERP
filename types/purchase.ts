export interface PurchaseBlock {
  billedQuantity: string | null;
  code: string;
  id: string;
  position: number;
  /** Null when the reader is not an admin; cost data is admin-only. */
  price: string | null;
  serial: number;
}

export interface Purchase {
  abbreviation: string;
  blocks: PurchaseBlock[];
  colourId: string;
  colourName: string;
  createdAt: string;
  id: string;
  marked: string;
  notes: string;
  purchaseNumber: number;
  quarryId: string;
  quarryName: string;
  unit: "CBM" | "Lump sum";
  updatedAt: string;
  version: number;
}

export interface PurchaseCreated {
  purchaseId: string;
  purchaseNumber: number;
  version: number;
}

export interface PurchaseUpdated {
  purchaseId: string;
  purchaseNumber: number;
  version: number;
}

export interface PurchaseEditBlock {
  billedQuantity: string | null;
  code: string;
  /** The block's own price; the edit read is administrator only, so it is always present. */
  price: string;
}

/** One purchase with every block, as the edit form loads it. */
export interface PurchaseEdit {
  blocks: PurchaseEditBlock[];
  colourId: string;
  colourName: string;
  id: string;
  marked: string;
  notes: string;
  purchaseNumber: number;
  quarryId: string;
  quarryName: string;
  unit: "CBM" | "Lump sum";
  version: number;
}
