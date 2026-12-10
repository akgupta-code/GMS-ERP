import { z } from "zod";
import { PROFILE_DISPLAY_NAME_MAX_LENGTH } from "@/constants/profiles";

const CONTROL_CHARACTER = /\p{Cc}/u;

// Messages match the database's own, so a name refused here reads the same as one refused there.
export const profileDisplayNameSchema = z
  .string()
  .trim()
  .max(
    PROFILE_DISPLAY_NAME_MAX_LENGTH,
    `Display name can be up to ${PROFILE_DISPLAY_NAME_MAX_LENGTH} characters.`
  )
  .refine((value) => !CONTROL_CHARACTER.test(value), "Display name cannot contain line breaks.");

/** The text fields of a profile save. The picture is a separate file part, checked by the route. */
export const profileFormSchema = z.object({
  displayName: profileDisplayNameSchema,
  removePhoto: z.boolean(),
});
