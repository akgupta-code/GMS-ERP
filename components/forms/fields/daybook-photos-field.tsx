"use client";

import { ImagePlusIcon, Trash2Icon } from "lucide-react";
import Image from "next/image";
import { type ChangeEvent, type MouseEvent, useCallback, useId, useRef, useState } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  DAYBOOK_PHOTO_JPEG_QUALITY,
  DAYBOOK_PHOTO_MAX_BYTES,
  DAYBOOK_PHOTO_MAX_COUNT,
  DAYBOOK_PHOTO_MAX_DIMENSION,
  DAYBOOK_PHOTO_MAX_PICKED_BYTES,
  DAYBOOK_PHOTO_MIME_TYPES,
} from "@/constants/daybook";
import { createRecordId } from "@/lib/factory/create-record-id";
import { compressPhoto } from "@/lib/images/compress-photo";
import { useUploadDaybookPhoto } from "@/queries/daybook/use-upload-daybook-photo";

/** A photo in the draft: uploading until the server returns its path, then ready or failed. */
export interface DaybookDraftPhoto {
  id: string;
  /** The signed link the thumbnail shows, once the photo is stored. */
  src?: string;
  state: "failed" | "ready" | "uploading";
  /** The stored path the entry names when it is saved, once the photo is stored. */
  storagePath?: string;
}

const PHOTO_ACCEPT = DAYBOOK_PHOTO_MIME_TYPES.join(",");

function isPhotoType(type: string): boolean {
  return DAYBOOK_PHOTO_MIME_TYPES.some((mime) => mime === type);
}

interface DaybookPhotosFieldProps {
  onChange: (update: (photos: DaybookDraftPhoto[]) => DaybookDraftPhoto[]) => void;
  photos: DaybookDraftPhoto[];
}

/** Up to five photos, compressed on the device and stored one at a time as they are picked. */
export function DaybookPhotosField({ onChange, photos }: DaybookPhotosFieldProps) {
  const userId = useSessionUserId();
  const { mutateAsync: uploadPhoto } = useUploadDaybookPhoto(userId);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const full = photos.length >= DAYBOOK_PHOTO_MAX_COUNT;
  const remaining = DAYBOOK_PHOTO_MAX_COUNT - photos.length;

  const attach = useCallback(
    async (id: string, file: File) => {
      try {
        const blob = await compressPhoto(file, {
          maxBytes: DAYBOOK_PHOTO_MAX_BYTES,
          maxDimension: DAYBOOK_PHOTO_MAX_DIMENSION,
          quality: DAYBOOK_PHOTO_JPEG_QUALITY,
        });
        const stored = await uploadPhoto(blob);
        onChange((current) =>
          current.map((photo) =>
            photo.id === id
              ? { id, src: stored.url, state: "ready", storagePath: stored.storagePath }
              : photo
          )
        );
      } catch (cause) {
        onChange((current) =>
          current.map((photo) => (photo.id === id ? { ...photo, state: "failed" } : photo))
        );
        setError(cause instanceof Error ? cause.message : "Unable to read this image.");
      }
    },
    [onChange, uploadPhoto]
  );

  const addFiles = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const picked = Array.from(event.target.files ?? []).slice(0, remaining);
      event.target.value = "";
      if (picked.length === 0) return;
      if (!picked.every((file) => isPhotoType(file.type))) {
        setError("Choose a JPEG, PNG or WebP image.");
        return;
      }
      if (picked.some((file) => file.size > DAYBOOK_PHOTO_MAX_PICKED_BYTES)) {
        setError("Choose an image smaller than 15 MB.");
        return;
      }
      setError(null);
      const uploads = picked.map((file) => {
        const id = createRecordId();
        onChange((current) => [...current, { id, state: "uploading" }]);
        return attach(id, file);
      });
      await Promise.all(uploads);
    },
    [attach, onChange, remaining]
  );

  const openPicker = useCallback(() => inputRef.current?.click(), []);

  const removePhoto = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const id = event.currentTarget.dataset.photo;
      onChange((current) => current.filter((photo) => photo.id !== id));
    },
    [onChange]
  );

  return (
    <Field className="gap-3">
      <div className="flex items-center justify-between gap-3">
        <FieldLabel htmlFor={inputId}>Photos (optional)</FieldLabel>
        <span className="text-muted-foreground text-xs tabular-nums">
          {photos.length} / {DAYBOOK_PHOTO_MAX_COUNT}
        </span>
      </div>
      <Input
        accept={PHOTO_ACCEPT}
        className="sr-only"
        disabled={full}
        id={inputId}
        multiple
        onChange={addFiles}
        ref={inputRef}
        tabIndex={-1}
        type="file"
      />
      <Button
        className="w-fit"
        disabled={full}
        onClick={openPicker}
        type="button"
        variant="outline"
      >
        <ImagePlusIcon data-icon="inline-start" />
        Add photo
      </Button>
      {error ? <FieldError>{error}</FieldError> : null}
      {photos.length > 0 ? (
        <ul className="flex flex-wrap gap-3">
          {photos.map((photo, index) => (
            <li className="flex w-24 min-w-0 flex-col gap-1" key={photo.id}>
              <div className="flex size-24 items-center justify-center overflow-hidden border bg-muted/40 text-center">
                {photo.state === "uploading" ? (
                  <span className="animate-pulse text-muted-foreground text-xs">Uploading…</span>
                ) : null}
                {photo.state === "failed" ? (
                  <span className="text-destructive text-xs">Not added</span>
                ) : null}
                {photo.state === "ready" && photo.src ? (
                  <Image
                    alt=""
                    className="size-full object-cover"
                    height={96}
                    src={photo.src}
                    unoptimized
                    width={96}
                  />
                ) : null}
              </div>
              <div className="flex justify-end">
                <Button
                  aria-label={`Remove photo ${index + 1}`}
                  data-photo={photo.id}
                  onClick={removePhoto}
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                >
                  <Trash2Icon />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </Field>
  );
}
