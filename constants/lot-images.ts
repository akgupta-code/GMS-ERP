export const LOT_IMAGE_MAX_COUNT = 5;
export const LOT_IMAGE_MAX_DIMENSION = 1200;
export const LOT_IMAGE_MAX_INPUT_BYTES = 15 * 1024 * 1024;
export const LOT_IMAGE_MAX_BYTES = 1024 * 1024;
export const LOT_IMAGE_JPEG_QUALITY = 0.65;
export const LOT_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const LOT_IMAGE_BUCKET = "lot-images";
/** Long enough for one page visit. Drafts keep storage paths, so no link outlives its visit. */
export const LOT_IMAGE_SIGNED_URL_SECONDS = 3600;
/** Links are read again well before they expire. */
export const LOT_IMAGE_LINKS_STALE_MS = (LOT_IMAGE_SIGNED_URL_SECONDS / 2) * 1000;
/** Must match the `lot_images_storage_path_check` constraint in the database. */
export const LOT_IMAGE_PATH_PATTERN =
  /^lots\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;
