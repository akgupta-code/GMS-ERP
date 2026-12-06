/** The day book's photo bucket: private, read and written by the server only, as `lot-images`. */
export const DAYBOOK_PHOTO_BUCKET = "daybook-photos";
export const DAYBOOK_PHOTO_MAX_COUNT = 5;
/** Must match the bucket's `file_size_limit` and the `byte_size` check in the migration. */
export const DAYBOOK_PHOTO_MAX_BYTES = 1_048_576;
/** Must match the bucket's `allowed_mime_types` in the migration. */
export const DAYBOOK_PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
/** Long enough for one page visit. The feed and the entry are read again on each visit. */
export const DAYBOOK_PHOTO_SIGNED_URL_SECONDS = 3600;
/** Must match the `storage_path` check in the migration. */
export const DAYBOOK_PHOTO_PATH_PATTERN =
  /^daybook\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;
/** The largest picked file accepted before compression, as the lot images accept. */
export const DAYBOOK_PHOTO_MAX_PICKED_BYTES = 15 * 1024 * 1024;
/** The longest side of a compressed photo, and its JPEG quality, as the lot images compress. */
export const DAYBOOK_PHOTO_MAX_DIMENSION = 1200;
export const DAYBOOK_PHOTO_JPEG_QUALITY = 0.65;

/** Must match the `key` check of `public.daybook_types`. */
export const DAYBOOK_TYPE_KEY_PATTERN = /^[a-z][a-z_]{0,39}$/;
export const DAYBOOK_PARTICULARS_MAX_LENGTH = 200;
export const DAYBOOK_DESCRIPTION_MAX_LENGTH = 4000;
export const DAYBOOK_NOTE_MAX_LENGTH = 2000;
/** The longest search text the feed and History accept. */
export const DAYBOOK_SEARCH_MAX_LENGTH = 200;

export const DAYBOOK_FEED_DEFAULT_LIMIT = 20;
/** One below the database's 100-row page cap: the route asks for one extra row to learn `hasMore`. */
export const DAYBOOK_FEED_MAX_LIMIT = 99;
export const DAYBOOK_HISTORY_DEFAULT_PAGE_SIZE = 50;
export const DAYBOOK_HISTORY_MAX_PAGE_SIZE = 100;

/** The value of a filter that is not set, as the History filters hold it. */
export const DAYBOOK_ALL_FILTER = "all";
/** The URL keys of the feed's search and filters, named as the API names them. */
export const DAYBOOK_FEED_PARAMS = {
  attention: "attention",
  author: "author",
  onOrBefore: "onOrBefore",
  search: "q",
  type: "type",
} as const;
/** The URL keys of History's search and filters. `from` and `to` are the entry date, as the record tables name them. */
export const DAYBOOK_HISTORY_PARAMS = {
  author: "author",
  from: "from",
  search: "q",
  to: "to",
  type: "type",
} as const;
/** History's page number, which scrolling replaced. An old link's copy is ignored, and dropped on the next write. */
export const DAYBOOK_HISTORY_RETIRED_PAGE_PARAM = "page";

/** The integer the database uses for an entry's `version`, `content_revision` and page numbers. */
export const DAYBOOK_INT_MAX = 2_147_483_647;

/** The day book screen. A notification opens `DAYBOOK_PATH?entry=<DBK-n>`; an older `entry=<id>` still opens. */
export const DAYBOOK_PATH = "/daybook";
/** The administrator's History page, reached from the day book screen. */
export const DAYBOOK_HISTORY_PATH = "/daybook/history";

/** The push payload's title and kind. The kind lets the client tell a day book alert apart. */
export const DAYBOOK_NOTIFICATION_TITLE = "Day book";
export const DAYBOOK_NOTIFICATION_KIND = "daybook";
