export function unknownPurchaseError(cause: unknown) {
  return new Error(
    "The save could not be confirmed. Press Save again to retry; the same request will not create a duplicate purchase.",
    { cause }
  );
}

export function unknownReceiptError(cause: unknown) {
  return new Error(
    "The save could not be confirmed. Press Save again to retry; the same request will not create a duplicate receipt.",
    { cause }
  );
}

export function unknownDressingError(cause: unknown) {
  return new Error(
    "The save could not be confirmed. Press Save again to retry; the same request will not create a duplicate dressing entry.",
    { cause }
  );
}

export function unknownSawingError(cause: unknown) {
  return new Error(
    "The save could not be confirmed. Press Save again to retry; the same request will not create a duplicate sawing job.",
    { cause }
  );
}

export function unknownSlabError(cause: unknown) {
  return new Error(
    "The save could not be confirmed. Press Save again to retry; the same request will not create a duplicate slab.",
    { cause }
  );
}

export function unknownProcessingError(cause: unknown) {
  return new Error(
    "The save could not be confirmed. Press Save again to retry; the same request will not create a duplicate processing entry.",
    { cause }
  );
}

export function unknownLotError(cause: unknown) {
  return new Error(
    "The save could not be confirmed. Press Save again to retry; the same request will not create a duplicate lot.",
    { cause }
  );
}

export function unknownLotSlabsError(cause: unknown) {
  return new Error(
    "The request could not be confirmed. Try again; the same request will not add the slabs twice.",
    { cause }
  );
}

export function unknownLotTransferError(cause: unknown) {
  return new Error(
    "The request could not be confirmed. Try again; the same request will not move the slabs twice.",
    { cause }
  );
}

export function unknownScrapError(cause: unknown) {
  return new Error(
    "The scrap could not be confirmed. Try again; the same request will not scrap the slabs twice.",
    { cause }
  );
}

export function unknownBookingCreateError(cause: unknown) {
  return new Error(
    "The save could not be confirmed. Press Save again to retry; the same request will not create a duplicate booking.",
    { cause }
  );
}

/** An edit has no request key, so a retry reports the revision it already moved past. */
export function unknownBookingEditError(cause: unknown) {
  return new Error(
    "The save could not be confirmed. Reopen the booking to check it before saving again.",
    { cause }
  );
}

export function unknownBookingDispatchError(cause: unknown) {
  return new Error(
    "The dispatch could not be confirmed. Press Dispatch again to retry; the same request will not dispatch the slabs twice.",
    { cause }
  );
}

export function unknownBookingActionError(cause: unknown) {
  return new Error(
    "The change could not be confirmed. Reopen the booking to check its status before trying again.",
    { cause }
  );
}
