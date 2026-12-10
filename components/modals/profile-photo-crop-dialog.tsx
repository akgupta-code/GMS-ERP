"use client";

import { type ChangeEvent, useCallback, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { Button } from "@/components/ui/button";
import { DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";
import { cropSquareToBlob } from "@/lib/images/square-crop";

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

interface ProfilePhotoCropDialogProps {
  onCancel: () => void;
  onCropped: (photo: Blob) => void;
  /** The picked image's object URL. The dialog is open while it is set. */
  source: string | null;
}

/** Crops a picked photo to a square. Nothing is uploaded here: the form sends the cropped result on save. */
export function ProfilePhotoCropDialog({
  onCancel,
  onCropped,
  source,
}: ProfilePhotoCropDialogProps) {
  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) onCancel();
    },
    [onCancel]
  );
  return (
    <BackDismissibleDialog onOpenChange={handleOpenChange} open={source !== null}>
      <BackDismissibleDialogContent className="erp-mobile-overlay">
        <DialogHeader>
          <DialogTitle>Profile photo</DialogTitle>
        </DialogHeader>
        {source === null ? null : (
          <CropEditor key={source} onCancel={onCancel} onCropped={onCropped} source={source} />
        )}
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}

interface CropEditorProps {
  onCancel: () => void;
  onCropped: (photo: Blob) => void;
  source: string;
}

function CropEditor({ onCancel, onCropped, source }: CropEditorProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [area, setArea] = useState<Area | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const handleCropComplete = useCallback((_croppedArea: Area, pixels: Area) => setArea(pixels), []);
  const changeZoom = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setZoom(Number(event.target.value));
  }, []);

  const save = useCallback(async () => {
    if (area === null) return;
    setPending(true);
    setError("");
    try {
      onCropped(await cropSquareToBlob(source, area));
    } catch (cropError) {
      setError(cropError instanceof Error ? cropError.message : "Unable to process this image.");
      setPending(false);
    }
  }, [area, onCropped, source]);

  return (
    <>
      <div className="relative h-72 w-full overflow-hidden bg-muted">
        <Cropper
          aspect={1}
          crop={crop}
          cropShape="round"
          image={source}
          maxZoom={MAX_ZOOM}
          minZoom={MIN_ZOOM}
          onCropChange={setCrop}
          onCropComplete={handleCropComplete}
          onZoomChange={setZoom}
          showGrid={false}
          zoom={zoom}
        />
      </div>
      <input
        aria-label="Zoom"
        className="w-full"
        max={MAX_ZOOM}
        min={MIN_ZOOM}
        onChange={changeZoom}
        step={0.01}
        type="range"
        value={zoom}
      />
      {error ? <FieldError>{error}</FieldError> : null}
      <DialogFooter>
        <Button onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <Button disabled={area === null || pending} onClick={save} type="button">
          Use photo
        </Button>
      </DialogFooter>
    </>
  );
}
