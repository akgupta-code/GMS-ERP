"use client";

import Image from "next/image";
import { type MouseEvent, useCallback, useState } from "react";
import { DaybookPhotoDialog } from "@/components/modals/daybook-photo-dialog";
import type { DaybookPhoto } from "@/types/daybook";

interface DaybookPhotoStripProps {
  /** A thumbnail whose link does not load (an expired or removed file): the page may read the photos again. */
  onImageError?: () => void;
  photos: DaybookPhoto[];
}

/** Photo thumbnails. A tap shows the photo at full size; no photos renders nothing. */
export function DaybookPhotoStrip({ onImageError, photos }: DaybookPhotoStripProps) {
  const [viewing, setViewing] = useState<DaybookPhoto | null>(null);

  const viewPhoto = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const path = event.currentTarget.dataset.photo;
      setViewing(photos.find((photo) => photo.storagePath === path) ?? null);
    },
    [photos]
  );

  const closeViewer = useCallback((open: boolean) => {
    if (!open) setViewing(null);
  }, []);

  if (photos.length === 0) return null;
  return (
    <>
      <ul aria-label="Photos" className="flex flex-wrap gap-2">
        {photos.map((photo, index) => (
          <li key={photo.storagePath}>
            <button
              aria-label={`View photo ${index + 1}`}
              className="block aspect-square w-16 overflow-hidden border bg-muted"
              data-photo={photo.storagePath}
              onClick={viewPhoto}
              type="button"
            >
              <Image
                alt=""
                className="size-full object-cover"
                height={64}
                onError={onImageError}
                src={photo.url}
                unoptimized
                width={64}
              />
            </button>
          </li>
        ))}
      </ul>
      <DaybookPhotoDialog onOpenChange={closeViewer} photo={viewing} />
    </>
  );
}
