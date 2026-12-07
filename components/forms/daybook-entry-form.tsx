"use client";

import { type ChangeEvent, type FormEvent, useCallback, useEffect, useId, useState } from "react";
import {
  type DaybookDraftPhoto,
  DaybookPhotosField,
} from "@/components/forms/fields/daybook-photos-field";
import { DaybookTypeField } from "@/components/forms/fields/daybook-type-field";
import { FormLoadingOverlay } from "@/components/forms/parts/form-loading-overlay";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useWriteFailure } from "@/hooks/use-write-failure";
import { unknownSaveOutcome } from "@/lib/daybook/save-error";
import { createRecordId } from "@/lib/factory/create-record-id";
import { daybookCreateSchema, daybookUpdateSchema } from "@/lib/validations/daybook";
import { useCreateDaybookEntry } from "@/queries/daybook/use-create-daybook-entry";
import { useDaybookFormContext } from "@/queries/daybook/use-daybook-form-context";
import { useRecordDaybookView } from "@/queries/daybook/use-record-daybook-view";
import { useUpdateDaybookEntry } from "@/queries/daybook/use-update-daybook-entry";
import type { DaybookPhoto } from "@/types/daybook";

/** The saved content an edit starts from. */
export interface DaybookEditableEntry {
  description: string;
  id: string;
  particulars: string;
  photos: DaybookPhoto[];
  typeKey: string;
  version: number;
}

interface DaybookEntryFormProps {
  /** The entry being edited. Omit it to log a new entry. */
  entry?: DaybookEditableEntry;
  onCancel: () => void;
  onSaved: () => void;
}

/** The fields that show their own refusal under them. Any other refusal is shown under the form. */
type DaybookFieldErrors = Partial<Record<"description" | "particulars" | "typeKey", string>>;

const FIELD_ERROR_KEYS = ["description", "particulars", "typeKey"] as const;

function isFieldKey(key: PropertyKey | undefined): key is (typeof FIELD_ERROR_KEYS)[number] {
  return FIELD_ERROR_KEYS.some((field) => field === key);
}

/** Splits the refusals into those that belong to a field and the one that belongs to the form. */
function sortIssues(issues: readonly { message: string; path: readonly PropertyKey[] }[]): {
  fields: DaybookFieldErrors;
  general: string | null;
} {
  const fields: DaybookFieldErrors = {};
  let general: string | null = null;
  for (const issue of issues) {
    const [key] = issue.path;
    if (isFieldKey(key)) fields[key] ??= issue.message;
    else general ??= issue.message;
  }
  return { fields, general };
}

/**
 * Logs a new entry or edits a pending one. The request id is made once per draft, so a retried
 * save of the same draft returns the entry it already created.
 */
export function DaybookEntryForm({ entry, onCancel, onSaved }: DaybookEntryFormProps) {
  const userId = useSessionUserId();
  const types = useDaybookFormContext(userId);
  const { refetch: refetchTypes } = types;
  const { mutateAsync: createEntry, isPending: creating } = useCreateDaybookEntry(userId);
  const { mutateAsync: updateEntry, isPending: updating } = useUpdateDaybookEntry(userId);
  const { mutate: recordView } = useRecordDaybookView(userId);
  const { role } = useRole();
  const writeFailure = useWriteFailure();
  const [requestId] = useState(createRecordId);
  const [typeKey, setTypeKey] = useState(entry?.typeKey ?? "");
  const [particulars, setParticulars] = useState(entry?.particulars ?? "");
  const [description, setDescription] = useState(entry?.description ?? "");
  const [photos, setPhotos] = useState<DaybookDraftPhoto[]>(() =>
    (entry?.photos ?? []).map((photo) => ({
      id: photo.storagePath,
      src: photo.url,
      state: "ready",
      storagePath: photo.storagePath,
    }))
  );
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<DaybookFieldErrors>({});
  const particularsId = useId();
  const descriptionId = useId();
  const busy = creating || updating || photos.some((photo) => photo.state === "uploading");
  // An edit's fields wait for the entry types they pick from; a create has no gate.
  const typesLoading = entry !== undefined && types.isPending;

  const retryTypes = useCallback(() => refetchTypes(), [refetchTypes]);
  // A refreshed list can drop the picked type (a refused save means it is unknown or inactive).
  useEffect(() => {
    if (types.data && typeKey && !types.data.some((type) => type.key === typeKey)) {
      setTypeKey("");
    }
  }, [types.data, typeKey]);
  const changeType = useCallback((next: string) => {
    setTypeKey(next);
    setFieldErrors((current) => ({ ...current, typeKey: undefined }));
  }, []);
  const changeParticulars = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setParticulars(event.target.value);
    setFieldErrors((current) => ({ ...current, particulars: undefined }));
  }, []);
  const changeDescription = useCallback((event: ChangeEvent<HTMLTextAreaElement>) => {
    setDescription(event.target.value);
    setFieldErrors((current) => ({ ...current, description: undefined }));
  }, []);

  const refuse = useCallback(
    (issues: readonly { message: string; path: readonly PropertyKey[] }[]) => {
      const sorted = sortIssues(issues);
      setFieldErrors(sorted.fields);
      setError(sorted.general);
    },
    []
  );

  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (busy) return;
      setError(null);
      if (photos.some((photo) => photo.state === "failed")) {
        setError("Remove the photo that could not be added.");
        return;
      }
      const photoPaths = photos.flatMap((photo) =>
        photo.state === "ready" && photo.storagePath ? [photo.storagePath] : []
      );
      const content = { description, particulars, photoPaths, typeKey };

      if (entry) {
        const parsed = daybookUpdateSchema.safeParse({ ...content, version: entry.version });
        if (!parsed.success) {
          refuse(parsed.error.issues);
          return;
        }
        try {
          await updateEntry({ entryId: entry.id, input: parsed.data });
          // An administrator's own edit is seen by them, so it does not raise the changed warning.
          if (role === "admin") recordView({ afterEdit: true, entryId: entry.id });
          onSaved();
        } catch (cause) {
          const failure = await writeFailure(cause, unknownSaveOutcome, "daybookEdit");
          setError(failure.message);
        }
        return;
      }

      const parsed = daybookCreateSchema.safeParse({ ...content, requestId });
      if (!parsed.success) {
        refuse(parsed.error.issues);
        return;
      }
      try {
        await createEntry(parsed.data);
        onSaved();
      } catch (cause) {
        const failure = await writeFailure(cause, unknownSaveOutcome, "daybookCreate");
        setError(failure.message);
      }
    },
    [
      busy,
      createEntry,
      description,
      entry,
      onSaved,
      particulars,
      photos,
      recordView,
      refuse,
      requestId,
      role,
      typeKey,
      updateEntry,
      writeFailure,
    ]
  );

  const fields = (
    <FieldGroup className="gap-5">
      <DaybookTypeField
        error={fieldErrors.typeKey}
        failed={types.isError}
        onChange={changeType}
        onRetry={retryTypes}
        types={types.data}
        value={typeKey}
      />
      <Field data-invalid={fieldErrors.particulars !== undefined}>
        <FieldLabel htmlFor={particularsId}>Particulars</FieldLabel>
        <Input
          aria-invalid={fieldErrors.particulars !== undefined}
          autoComplete="off"
          id={particularsId}
          onChange={changeParticulars}
          value={particulars}
        />
        {fieldErrors.particulars ? (
          <FieldError role="alert">{fieldErrors.particulars}</FieldError>
        ) : null}
      </Field>
      <Field data-invalid={fieldErrors.description !== undefined}>
        <FieldLabel htmlFor={descriptionId}>Description (optional)</FieldLabel>
        <Textarea
          aria-invalid={fieldErrors.description !== undefined}
          id={descriptionId}
          onChange={changeDescription}
          rows={4}
          value={description}
        />
        {fieldErrors.description ? (
          <FieldError role="alert">{fieldErrors.description}</FieldError>
        ) : null}
      </Field>
      <DaybookPhotosField onChange={setPhotos} photos={photos} />
    </FieldGroup>
  );
  const body = entry ? (
    <FormLoadingOverlay loading={typesLoading}>{fields}</FormLoadingOverlay>
  ) : (
    fields
  );
  return (
    <form className="erp-record-details" onSubmit={submit}>
      <div className="erp-record-details-body flex flex-col gap-5">
        {body}
        {error ? <FieldError>{error}</FieldError> : null}
      </div>
      <div className="erp-sheet-form-footer flex justify-end gap-2 border-t bg-card p-5">
        <Button onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <Button className="whitespace-nowrap" disabled={busy || typesLoading} type="submit">
          {entry ? "Save changes" : "Save entry"}
        </Button>
      </div>
    </form>
  );
}
