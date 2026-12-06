"use client";

import Image from "next/image";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { DialogTitle } from "@/components/ui/dialog";
import type { DaybookPhoto } from "@/types/daybook";

interface DaybookPhotoDialogProps {
  onOpenChange: (open: boolean) => void;
  /** The photo to show, or `null` while the viewer is closed. */
  photo: DaybookPhoto | null;
}

/** One day book photo at full size. */
export function DaybookPhotoDialog({ onOpenChange, photo }: DaybookPhotoDialogProps) {
  return (
    <BackDismissibleDialog onOpenChange={onOpenChange} open={photo !== null}>
      <BackDismissibleDialogContent
        aria-describedby={undefined}
        className="erp-mobile-overlay sm:max-w-3xl"
      >
        <DialogTitle className="sr-only">Photo</DialogTitle>
        {photo ? (
          <Image
            alt="Day book photo"
            className="h-auto max-h-[80dvh] w-full object-contain"
            height={900}
            src={photo.url}
            unoptimized
            width={1200}
          />
        ) : null}
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
