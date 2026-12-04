import { useMutation } from "@tanstack/react-query";
import { uploadDaybookPhoto } from "@/fetchers/daybook";

/** Stores one photo. No read changes until the entry that names it is saved. */
export function useUploadDaybookPhoto(userId: string) {
  return useMutation({
    mutationFn: (photo: Blob) => uploadDaybookPhoto(userId, photo),
  });
}
