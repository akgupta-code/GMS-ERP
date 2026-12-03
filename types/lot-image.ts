export interface LotImage {
  id: string;
  name: string;
  note: string;
  /** A short-lived signed URL for the stored object. */
  src: string;
  storagePath: string;
}

/**
 * A lot image as a draft holds it. A draft keeps the Storage path only; `src` is the signed link
 * shown for this session and is dropped before the draft is saved.
 */
export interface DraftLotImage {
  id: string;
  name: string;
  note: string;
  src?: string;
  storagePath?: string;
}

export interface LotImageUpload {
  storagePath: string;
  url: string;
}
