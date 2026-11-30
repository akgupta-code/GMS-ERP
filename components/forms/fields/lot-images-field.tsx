"use client";

import { ImagePlusIcon, Trash2Icon } from "lucide-react";
import Image from "next/image";
import { type ChangeEvent, type MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FACTORY_NOTES_MAX_LENGTH } from "@/constants/factory-form";
import {
  LOT_IMAGE_JPEG_QUALITY,
  LOT_IMAGE_MAX_COUNT,
  LOT_IMAGE_MAX_DATA_LENGTH,
  LOT_IMAGE_MAX_DIMENSION,
  LOT_IMAGE_MAX_INPUT_BYTES,
  LOT_IMAGE_MIME_TYPES,
} from "@/constants/lot-images";
import { createRecordId } from "@/lib/factory/create-record-id";
import type { LotImage } from "@/types/lot-image";

interface LotImagesFieldProps {
  images: LotImage[];
  onBusyChange: (busy: boolean) => void;
  onChange: (change: (images: LotImage[]) => LotImage[]) => void;
}

function prepareImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new window.Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      try {
        const scale = Math.min(1, LOT_IMAGE_MAX_DIMENSION / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Unable to process this image."));
          return;
        }
        context.fillStyle = "white";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const src = canvas.toDataURL("image/jpeg", LOT_IMAGE_JPEG_QUALITY);
        if (src.length > LOT_IMAGE_MAX_DATA_LENGTH) {
          reject(new Error("Image is too detailed to save locally. Choose a smaller image."));
          return;
        }
        resolve(src);
      } catch {
        reject(new Error("Unable to process this image."));
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Unable to read this image."));
    };
    image.src = url;
  });
}

export function LotImagesField({ images, onBusyChange, onChange }: LotImagesFieldProps) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const mounted = useRef(true);
  const isMounted = useCallback(() => mounted.current, []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const updateNote = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => {
      const id = event.currentTarget.dataset.image;
      const note = event.currentTarget.value;
      onChange((current) => current.map((item) => (item.id === id ? { ...item, note } : item)));
    },
    [onChange]
  );
  const removeImage = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const id = event.currentTarget.dataset.image;
      onChange((current) => current.filter((item) => item.id !== id));
    },
    [onChange]
  );
  const openFilePicker = useCallback(() => inputRef.current?.click(), []);
  const addImage = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;
      if (!LOT_IMAGE_MIME_TYPES.includes(file.type)) {
        setError("Choose a JPEG, PNG or WebP image.");
        return;
      }
      if (file.size > LOT_IMAGE_MAX_INPUT_BYTES) {
        setError("Choose an image smaller than 15 MB.");
        return;
      }
      setError(null);
      setBusy(true);
      onBusyChange(true);
      try {
        const src = await prepareImage(file);
        // The component can unmount while image decoding is pending.
        // biome-ignore lint/suspicious/noUnnecessaryConditions: Effect cleanup can change this ref during the await.
        if (!isMounted()) return;
        const image = { id: createRecordId(), name: file.name, note: "", src };
        onChange((current) => [...current, image]);
      } catch (cause) {
        if (isMounted())
          setError(cause instanceof Error ? cause.message : "Unable to read this image.");
      } finally {
        // biome-ignore lint/suspicious/noUnnecessaryConditions: Effect cleanup can change this ref during the await.
        if (isMounted()) {
          setBusy(false);
          onBusyChange(false);
        }
      }
    },
    [isMounted, onBusyChange, onChange]
  );

  return (
    <Field className="gap-3">
      <div className="flex items-center justify-between gap-3">
        <FieldLabel htmlFor="lot-images">Images (optional)</FieldLabel>
        <span className="text-muted-foreground text-xs tabular-nums">
          {images.length} / {LOT_IMAGE_MAX_COUNT}
        </span>
      </div>
      <Input
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        disabled={busy || images.length >= LOT_IMAGE_MAX_COUNT}
        id="lot-images"
        onChange={addImage}
        ref={inputRef}
        tabIndex={-1}
        type="file"
      />
      <Button
        className="w-fit"
        disabled={busy || images.length >= LOT_IMAGE_MAX_COUNT}
        onClick={openFilePicker}
        type="button"
        variant="outline"
      >
        <ImagePlusIcon data-icon="inline-start" />
        {busy ? "Adding image…" : "Add image"}
      </Button>
      {error ? <FieldError role="alert">{error}</FieldError> : null}
      {images.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {images.map((image) => (
            <li className="flex min-w-0 flex-col border bg-card" key={image.id}>
              <div className="flex h-44 items-center justify-center overflow-hidden bg-muted/40 p-2">
                <Image
                  alt={image.name}
                  className="h-full w-full object-contain"
                  height={320}
                  src={image.src}
                  unoptimized
                  width={480}
                />
              </div>
              <div className="flex min-w-0 flex-col gap-3 p-3">
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <span className="min-w-0 truncate font-medium text-sm" title={image.name}>
                    {image.name}
                  </span>
                  <Button
                    aria-label={`Remove ${image.name}`}
                    data-image={image.id}
                    onClick={removeImage}
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <Trash2Icon />
                  </Button>
                </div>
                <Field>
                  <FieldLabel htmlFor={`lot-image-note-${image.id}`}>
                    Image note (optional)
                  </FieldLabel>
                  <Textarea
                    data-image={image.id}
                    id={`lot-image-note-${image.id}`}
                    maxLength={FACTORY_NOTES_MAX_LENGTH}
                    onChange={updateNote}
                    rows={2}
                    value={image.note}
                  />
                </Field>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </Field>
  );
}
