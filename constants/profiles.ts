/** The profile picture bucket: private, read and written by the server only, as the day book photos are. */
export const PROFILE_AVATAR_BUCKET = "profile-avatars";
/** Must match the bucket's `file_size_limit` in migration `20261207202529_user_profiles`. */
export const PROFILE_AVATAR_MAX_BYTES = 524_288;
/** Must match the bucket's `allowed_mime_types` in the migration. */
export const PROFILE_AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
/** Long enough for one page visit, as the day book photos. The profile is read again on each visit. */
export const PROFILE_AVATAR_SIGNED_URL_SECONDS = 3600;
/** The picture is cropped to a square and drawn at this size before upload. */
export const PROFILE_AVATAR_SIZE = 256;
/** The largest picked file accepted before cropping. */
export const PROFILE_PICKED_MAX_BYTES = 5 * 1024 * 1024;
/** The whole save body: the picture plus room for the form fields. */
export const PROFILE_REQUEST_MAX_BYTES = PROFILE_AVATAR_MAX_BYTES + 65_536;
/** Must match the `display_name` check and `set_my_profile` in the migration. */
export const PROFILE_DISPLAY_NAME_MAX_LENGTH = 40;
