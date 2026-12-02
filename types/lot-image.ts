export interface LotImage {
  id: string;
  name: string;
  note: string;
  /** A data URL for a legacy image, or a short-lived signed URL for a stored one. */
  src: string;
  /** The Storage object once stored; absent while a legacy image still holds its data URL. */
  storagePath?: string;
}

export interface LotImageUpload {
  storagePath: string;
  url: string;
}
