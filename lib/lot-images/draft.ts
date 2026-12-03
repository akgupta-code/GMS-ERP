import type { FactoryDraft } from "@/lib/factory/factory-operations";
import type { DraftLotImage } from "@/types/lot-image";

function withoutLink({ src, ...image }: DraftLotImage): DraftLotImage {
  return image;
}

/**
 * The draft as it is kept in browser storage. An image keeps its Storage path only: its signed link
 * expires, and the form signs it again when the draft opens.
 */
export function draftForStorage(draft: FactoryDraft): FactoryDraft {
  if (draft.lotImages === undefined) return draft;
  return { ...draft, lotImages: draft.lotImages.map(withoutLink) };
}
