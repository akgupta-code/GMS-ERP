export const LOT_IMAGE_MAX_COUNT = 5;
export const LOT_IMAGE_MAX_DIMENSION = 1200;
export const LOT_IMAGE_MAX_INPUT_BYTES = 15 * 1024 * 1024;
export const LOT_IMAGE_MAX_BYTES = 1024 * 1024;
export const LOT_IMAGE_JPEG_QUALITY = 0.65;
export const LOT_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const LOT_IMAGE_BUCKET = "lot-images";
/** Long enough for one page visit, short enough that a copy kept in a draft stops working soon. */
export const LOT_IMAGE_SIGNED_URL_SECONDS = 3600;
/** Must match the `lot_images_storage_path_check` constraint in the database. */
export const LOT_IMAGE_PATH_PATTERN =
  /^lots\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;
