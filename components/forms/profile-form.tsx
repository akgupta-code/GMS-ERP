"use client";

import { type ChangeEvent, type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { ProfilePhotoCropDialog } from "@/components/modals/profile-photo-crop-dialog";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PROFILE_AVATAR_MIME_TYPES, PROFILE_PICKED_MAX_BYTES } from "@/constants/profiles";
import { effectiveDisplayName } from "@/lib/profiles/display-name";
import { profileDisplayNameSchema } from "@/lib/validations/profile";
import { useMyProfile, useSaveMyProfile } from "@/queries/profile/use-my-profile";
import type { MyProfile } from "@/types/profile";

const PICKED_TYPES: readonly string[] = PROFILE_AVATAR_MIME_TYPES;

/** The member's own display name and profile picture. The picture is cropped before the save sends it. */
export function ProfileForm() {
  const query = useMyProfile();
  if (query.isError) return <FieldError>{query.error.message}</FieldError>;
  if (query.data === undefined) return <ProfileSkeleton />;
  return <ProfileFields profile={query.data} />;
}

/** Shaped like the loaded form: an avatar row, then a label over an input row, so the card does not jump when the profile loads. */
function ProfileSkeleton() {
  return (
    <div className="flex w-full flex-col gap-5">
      <Skeleton className="size-10 rounded-full" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-full max-w-sm" />
      </div>
    </div>
  );
}

interface ProfileFieldsProps {
  profile: MyProfile;
}

function ProfileFields({ profile }: ProfileFieldsProps) {
  const save = useSaveMyProfile();
  const inputRef = useRef<HTMLInputElement>(null);
  // With no saved name the field starts with the email's part before `@`, the name the member is shown by.
  const savedName = effectiveDisplayName(profile.displayName, profile.email);
  const emailName = effectiveDisplayName(null, profile.email);
  const [name, setName] = useState(savedName);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [pickedUrl, setPickedUrl] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Each preview is an object URL: it is released once it is replaced or the form leaves the page.
  useEffect(() => {
    if (photoUrl === null) return;
    return () => URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);
  useEffect(() => {
    if (pickedUrl === null) return;
    return () => URL.revokeObjectURL(pickedUrl);
  }, [pickedUrl]);

  const trimmedName = name.trim();
  const shownUrl = removePhoto ? null : (photoUrl ?? profile.avatarUrl);
  const nameChanged = trimmedName !== savedName;
  const dirty = nameChanged || photo !== null || removePhoto;

  const changeName = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setName(event.target.value);
  }, []);

  const choosePhoto = useCallback(() => inputRef.current?.click(), []);

  const pickFile = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Clear the input so picking the same file again still fires a change.
    event.target.value = "";
    if (!file) return;
    if (!PICKED_TYPES.includes(file.type)) {
      setError("Choose a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size > PROFILE_PICKED_MAX_BYTES) {
      setError("Choose a photo up to 5 MB.");
      return;
    }
    setError("");
    setPickedUrl(URL.createObjectURL(file));
  }, []);

  const cancelCrop = useCallback(() => setPickedUrl(null), []);

  const cropped = useCallback((blob: Blob) => {
    setPhoto(blob);
    setPhotoUrl(URL.createObjectURL(blob));
    setRemovePhoto(false);
    setPickedUrl(null);
    setError("");
  }, []);

  const removeSelectedPhoto = useCallback(() => {
    setPhoto(null);
    setPhotoUrl(null);
    // A picture that was only picked and never saved has nothing to remove on the server.
    setRemovePhoto(profile.avatarUrl !== null);
  }, [profile.avatarUrl]);

  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      // An untouched email-based name is not saved, so a photo-only save does not store it as a name.
      const keepsEmailName = profile.displayName === null && trimmedName === emailName;
      const parsed = profileDisplayNameSchema.safeParse(keepsEmailName ? "" : name);
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "Invalid display name.");
        return;
      }
      setError("");
      save.mutate(
        { displayName: parsed.data, photo, removePhoto },
        {
          onError: (saveError) => setError(saveError.message),
          onSuccess: (saved) => {
            setName(effectiveDisplayName(saved.displayName, saved.email));
            setPhoto(null);
            setPhotoUrl(null);
            setRemovePhoto(false);
          },
        }
      );
    },
    [emailName, name, photo, profile.displayName, removePhoto, save, trimmedName]
  );

  return (
    <>
      <form aria-busy={save.isPending} className="flex w-full flex-col gap-5" onSubmit={submit}>
        <div className="flex flex-wrap items-center gap-3">
          <UserAvatar
            name={effectiveDisplayName(trimmedName, profile.email)}
            photoUrl={shownUrl}
            size="lg"
          />
          <Button onClick={choosePhoto} type="button" variant="outline">
            {shownUrl ? "Change photo" : "Choose photo"}
          </Button>
          {shownUrl ? (
            <Button onClick={removeSelectedPhoto} type="button" variant="outline">
              Remove photo
            </Button>
          ) : null}
          <input
            accept={PROFILE_AVATAR_MIME_TYPES.join(",")}
            className="hidden"
            onChange={pickFile}
            ref={inputRef}
            type="file"
          />
        </div>
        <Field>
          <FieldLabel htmlFor="profile-display-name">Display name</FieldLabel>
          <div className="flex items-center gap-2">
            <Input
              autoComplete="name"
              className="min-w-0 max-w-sm flex-1"
              id="profile-display-name"
              onChange={changeName}
              value={name}
            />
            <Button
              className="shrink-0 disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
              disabled={!dirty || save.isPending}
              type="submit"
            >
              Save
            </Button>
          </div>
          {error ? <FieldError>{error}</FieldError> : null}
        </Field>
      </form>
      <ProfilePhotoCropDialog onCancel={cancelCrop} onCropped={cropped} source={pickedUrl} />
    </>
  );
}
