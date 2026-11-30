// v2 drafts store master ids with their display labels; v1 stored master names, so its entries are
// left untouched under the old key and simply never read again.
export const BACKEND_FORM_DRAFT_STORAGE_KEY = "granite-backend-form-drafts-v2";
export const FORM_DRAFT_STORAGE_VERSION = 1;
export const FORM_DRAFT_STORAGE_ERRORS = {
  invalid:
    "Saved drafts could not be read. They have been left untouched. New changes are only kept for this session.",
  unavailable:
    "Drafts could not be saved to this browser. Keep this tab open and retry before leaving.",
} as const;
