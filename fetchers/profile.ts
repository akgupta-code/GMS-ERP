import type { MyProfile } from "@/types/profile";

/** The inputs of one profile save. A null `photo` with `removePhoto` false keeps the current picture. */
export interface SaveMyProfileInput {
  displayName: string;
  photo: Blob | null;
  removePhoto: boolean;
}

async function readProfile(response: Response): Promise<MyProfile> {
  const body: { data?: MyProfile; message?: string; success?: boolean } | null = await response
    .json()
    .catch(() => null);
  if (!(response.ok && body?.success && body.data)) {
    throw new Error(body?.message ?? "The request could not be completed.");
  }
  return body.data;
}

/** The signed-in member's own display name and picture. */
export async function fetchMyProfile(userId: string): Promise<MyProfile> {
  const response = await fetch("/api/profile", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
  });
  return await readProfile(response);
}

/**
 * Saves the name and the picture in one request. The body is multipart so the cropped picture travels
 * with the name. The browser sets the multipart boundary, so no Content-Type is sent here.
 */
export async function saveMyProfile(userId: string, input: SaveMyProfileInput): Promise<MyProfile> {
  const body = new FormData();
  body.set("displayName", input.displayName);
  if (input.photo) body.set("photo", input.photo, "profile-photo");
  if (input.removePhoto) body.set("removePhoto", "1");
  const response = await fetch("/api/profile", {
    body,
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "PUT",
  });
  return await readProfile(response);
}
