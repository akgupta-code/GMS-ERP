import { z } from "zod";
import {
  DAYBOOK_DESCRIPTION_MAX_LENGTH,
  DAYBOOK_FEED_DEFAULT_LIMIT,
  DAYBOOK_FEED_MAX_LIMIT,
  DAYBOOK_HISTORY_DEFAULT_PAGE_SIZE,
  DAYBOOK_HISTORY_MAX_PAGE_SIZE,
  DAYBOOK_INT_MAX,
  DAYBOOK_NOTE_MAX_LENGTH,
  DAYBOOK_PARTICULARS_MAX_LENGTH,
  DAYBOOK_PHOTO_MAX_COUNT,
  DAYBOOK_PHOTO_PATH_PATTERN,
  DAYBOOK_SEARCH_MAX_LENGTH,
  DAYBOOK_TYPE_KEY_PATTERN,
} from "@/constants/daybook";

// Messages match the database's own, so a value refused here reads the same as one refused there.
const typeKey = z.string().regex(DAYBOOK_TYPE_KEY_PATTERN, "Choose a type for this entry.");

const particulars = z
  .string()
  .trim()
  .min(1, "Enter particulars for this entry.")
  .max(
    DAYBOOK_PARTICULARS_MAX_LENGTH,
    `Particulars can be up to ${DAYBOOK_PARTICULARS_MAX_LENGTH} characters.`
  );

const description = z
  .string()
  .trim()
  .max(
    DAYBOOK_DESCRIPTION_MAX_LENGTH,
    `Description can be up to ${DAYBOOK_DESCRIPTION_MAX_LENGTH} characters.`
  );

const photoPath = z
  .string()
  .regex(DAYBOOK_PHOTO_PATH_PATTERN, "A photo could not be saved. Attach it again.");

const photoPaths = z
  .array(photoPath)
  .max(DAYBOOK_PHOTO_MAX_COUNT, `An entry can have up to ${DAYBOOK_PHOTO_MAX_COUNT} photos.`)
  .refine((paths) => new Set(paths).size === paths.length, "A photo can be attached only once.");

/** The optimistic-concurrency version in a JSON body. */
const bodyVersion = z.number().int().positive().max(DAYBOOK_INT_MAX);

/** The same version in a query string, where the value arrives as text. */
export const daybookVersionQuerySchema = z.strictObject({
  version: z.coerce.number().int().positive().max(DAYBOOK_INT_MAX),
});

/** An entry's reference number, as the `DBK-n` code carries it. */
export const daybookEntryNumberQuerySchema = z.strictObject({
  number: z.coerce.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
});

export const daybookCreateSchema = z.strictObject({
  description: description.default(""),
  particulars,
  photoPaths: photoPaths.default([]),
  requestId: z.uuid(),
  typeKey,
});

export type DaybookCreateInput = z.infer<typeof daybookCreateSchema>;

export const daybookUpdateSchema = z.strictObject({
  description: description.default(""),
  particulars,
  photoPaths: photoPaths.default([]),
  typeKey,
  version: bodyVersion,
});

export type DaybookUpdateInput = z.infer<typeof daybookUpdateSchema>;

export const daybookNoteSchema = z.strictObject({
  note: z
    .string()
    .trim()
    .max(
      DAYBOOK_NOTE_MAX_LENGTH,
      `The accounting note can be up to ${DAYBOOK_NOTE_MAX_LENGTH} characters.`
    ),
  version: bodyVersion,
});

export type DaybookNoteInput = z.infer<typeof daybookNoteSchema>;

export const daybookDoneSchema = z.strictObject({
  /** The content revision the administrator was shown after a changed-after-view refusal. */
  acknowledgedRevision: z.number().int().positive().max(DAYBOOK_INT_MAX).nullable().default(null),
  version: bodyVersion,
});

export type DaybookDoneInput = z.infer<typeof daybookDoneSchema>;

export const daybookVersionBodySchema = z.strictObject({
  version: bodyVersion,
});

/**
 * The pending feed's query. `before` and `beforeId` come from the previous page's last row and
 * travel together or not at all.
 */
/** Search text, trimmed. Empty means no search. */
const searchText = z
  .string()
  .trim()
  .max(DAYBOOK_SEARCH_MAX_LENGTH, `Search can be up to ${DAYBOOK_SEARCH_MAX_LENGTH} characters.`)
  .default("");

const authorId = z.uuid("Choose an author.");

/** The administrator's attention filter. Employees are refused by the database, not here. */
export const daybookAttentionSchema = z.enum(["changed", "unviewed", "photos", "note"], {
  message: "Choose a review filter.",
});

/**
 * The pending feed's query. `before` and `beforeId` come from the previous page's last row and
 * travel together or not at all. The filters narrow the feed; `onOrBefore` is a factory day.
 */
export const daybookFeedQuerySchema = z
  .strictObject({
    attention: daybookAttentionSchema.optional(),
    author: authorId.optional(),
    before: z.iso.datetime({ offset: true }).optional(),
    beforeId: z.uuid().optional(),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(DAYBOOK_FEED_MAX_LIMIT)
      .default(DAYBOOK_FEED_DEFAULT_LIMIT),
    onOrBefore: z.iso.date().optional(),
    q: searchText,
    type: typeKey.optional(),
  })
  .refine((query) => (query.before === undefined) === (query.beforeId === undefined), {
    message: "invalid cursor",
  });

export const daybookHistoryQuerySchema = z.strictObject({
  author: authorId.optional(),
  from: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(DAYBOOK_HISTORY_MAX_PAGE_SIZE)
    .default(DAYBOOK_HISTORY_DEFAULT_PAGE_SIZE),
  q: searchText,
  to: z.iso.date().optional(),
  type: typeKey.optional(),
});

export const daybookEntryIdSchema = z.uuid();
