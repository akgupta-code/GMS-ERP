import { PROFILE_AVATAR_SIZE } from "@/constants/profiles";

/** A crop in the picked image's own pixels, as the cropper reports it. */
export interface SquareCropArea {
  height: number;
  width: number;
  x: number;
  y: number;
}

const ENCODE_QUALITY = 0.9;

/**
 * Draws the cropped square at the profile picture size and encodes it. The browser encodes WebP where it
 * can and falls back to PNG; the server accepts both, so either result is saved as it is.
 */
export function cropSquareToBlob(source: string, area: SquareCropArea): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = PROFILE_AVATAR_SIZE;
      canvas.height = PROFILE_AVATAR_SIZE;
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Unable to process this image."));
        return;
      }
      context.drawImage(
        image,
        area.x,
        area.y,
        area.width,
        area.height,
        0,
        0,
        PROFILE_AVATAR_SIZE,
        PROFILE_AVATAR_SIZE
      );
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Unable to process this image."))),
        "image/webp",
        ENCODE_QUALITY
      );
    };
    image.onerror = () => reject(new Error("Unable to process this image."));
    image.src = source;
  });
}
