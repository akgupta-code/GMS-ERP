export interface CompressPhotoOptions {
  /** The largest encoded size accepted. A larger result is refused rather than stored. */
  maxBytes: number;
  /** The longest side, in pixels, after the picked image is scaled down. */
  maxDimension: number;
  /** The JPEG quality, from 0 to 1. */
  quality: number;
}

/** Re-encodes a picked image as a JPEG within the size and byte caps. The server stores the bytes it receives. */
export function compressPhoto(file: File, options: CompressPhotoOptions): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new window.Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      try {
        const scale = Math.min(1, options.maxDimension / Math.max(image.width, image.height));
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
        canvas.toBlob(
          (blob) => {
            if (blob === null) {
              reject(new Error("Unable to process this image."));
              return;
            }
            if (blob.size > options.maxBytes) {
              reject(new Error("Image is too large to save. Choose a smaller image."));
              return;
            }
            resolve(blob);
          },
          "image/jpeg",
          options.quality
        );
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
