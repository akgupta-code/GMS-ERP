// biome-ignore-all lint/a11y/noNoninteractiveTabindex: The scrollable note must be keyboard accessible.
"use client";

import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, Maximize2Icon } from "lucide-react";
import Image from "next/image";
import { type KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { Button } from "@/components/ui/button";
import { DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { LotImage } from "@/types/lot-image";

interface LotImageDialogProps {
  image: LotImage;
  images: LotImage[];
}

export function LotImageDialog({ image, images }: LotImageDialogProps) {
  const [selectedId, setSelectedId] = useState(image.id);
  const noteRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const closeNoteOnOutsidePress = (event: PointerEvent) => {
      const note = noteRef.current;
      if (note?.open && event.target instanceof Node && !note.contains(event.target)) {
        note.open = false;
      }
    };
    document.addEventListener("pointerdown", closeNoteOnOutsidePress);
    return () => document.removeEventListener("pointerdown", closeNoteOnOutsidePress);
  }, []);
  const selectedIndex = Math.max(
    0,
    images.findIndex((item) => item.id === selectedId)
  );
  const selected = images[selectedIndex] ?? image;
  const previous = useCallback(() => {
    const item = images[selectedIndex - 1];
    if (item) setSelectedId(item.id);
  }, [images, selectedIndex]);
  const next = useCallback(() => {
    const item = images[selectedIndex + 1];
    if (item) setSelectedId(item.id);
  }, [images, selectedIndex]);
  const onOpenChange = useCallback(
    (open: boolean) => {
      if (open) setSelectedId(image.id);
    },
    [image.id]
  );
  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        previous();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        next();
      }
    },
    [next, previous]
  );
  return (
    <BackDismissibleDialog onOpenChange={onOpenChange}>
      <DialogTrigger
        render={
          <button
            aria-label={`View ${image.name} full screen`}
            className="group relative flex max-h-80 w-full items-center justify-center bg-muted/40 p-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            type="button"
          />
        }
      >
        <Image
          alt={image.name}
          className="h-auto max-h-72 w-full object-contain"
          height={400}
          src={image.src}
          unoptimized
          width={600}
        />
        <span className="absolute right-3 bottom-3 flex size-8 items-center justify-center bg-background/90 text-foreground">
          <Maximize2Icon aria-hidden="true" className="size-4" />
        </span>
      </DialogTrigger>
      <BackDismissibleDialogContent
        className="flex h-[100dvh] max-h-[100dvh] w-screen max-w-none flex-col gap-0 bg-background p-0 pt-[env(safe-area-inset-top)] sm:max-w-none [&_[data-slot=dialog-close]]:size-11 md:[&_[data-slot=dialog-close]]:size-8"
        onKeyDown={onKeyDown}
      >
        <DialogHeader className="min-w-0 border-b px-4 py-5 pr-16 md:px-5 md:pr-16">
          <div className="flex min-w-0 items-center gap-4">
            <DialogTitle className="min-w-0 flex-1 truncate" title={selected.name}>
              {selected.name}
            </DialogTitle>
            {images.length > 1 ? (
              <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
                {selectedIndex + 1} / {images.length}
              </span>
            ) : null}
          </div>
        </DialogHeader>
        <div className="relative min-h-0 min-w-0 flex-1 bg-muted/40">
          <Image
            alt={selected.name}
            className="object-contain p-3 sm:p-6"
            fill
            sizes="100vw"
            src={selected.src}
            unoptimized
          />
          {selected.note ? (
            <details
              className="group absolute inset-x-0 bottom-0 border-t bg-background md:inset-x-auto md:top-0 md:right-0 md:bottom-auto md:w-80 md:border-t-0 md:border-b md:border-l"
              key={selected.id}
              ref={noteRef}
            >
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 px-4 font-semibold text-sm outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-ring md:px-5 [&::-webkit-details-marker]:hidden">
                Notes
                <ChevronDownIcon aria-hidden="true" className="size-4 group-open:rotate-180" />
              </summary>
              <section
                aria-label="Image note"
                className="max-h-[25dvh] overflow-y-auto border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:px-5 md:pb-3"
                tabIndex={0}
              >
                <p className="whitespace-pre-wrap break-words text-foreground text-sm leading-relaxed">
                  {selected.note}
                </p>
              </section>
            </details>
          ) : null}
        </div>
        {images.length > 1 ? (
          <div className="pointer-events-none absolute inset-x-3 top-1/2 flex -translate-y-1/2 justify-between sm:inset-x-5">
            <Button
              aria-label="Previous image"
              className="pointer-events-auto size-11 disabled:opacity-100"
              disabled={selectedIndex === 0}
              onClick={previous}
              size="icon"
              style={{
                backgroundColor: "rgb(var(--background-rgb))",
                color:
                  selectedIndex === 0
                    ? "rgb(var(--muted-foreground-rgb))"
                    : "rgb(var(--foreground-rgb))",
                opacity: 1,
              }}
              type="button"
              variant="outline"
            >
              <ChevronLeftIcon />
            </Button>
            <Button
              aria-label="Next image"
              className="pointer-events-auto size-11 disabled:opacity-100"
              disabled={selectedIndex === images.length - 1}
              onClick={next}
              size="icon"
              style={{
                backgroundColor: "rgb(var(--background-rgb))",
                color:
                  selectedIndex === images.length - 1
                    ? "rgb(var(--muted-foreground-rgb))"
                    : "rgb(var(--foreground-rgb))",
                opacity: 1,
              }}
              type="button"
              variant="outline"
            >
              <ChevronRightIcon />
            </Button>
          </div>
        ) : null}
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
