"use client";

import { type ChangeEvent, type FormEvent, useCallback, useEffect, useId, useState } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { useWriteFailure } from "@/hooks/use-write-failure";
import { unknownSaveOutcome } from "@/lib/daybook/save-error";
import { daybookNoteSchema } from "@/lib/validations/daybook";
import { useSaveDaybookNote } from "@/queries/daybook/use-save-daybook-note";

export interface DaybookNoteSaved {
  note: string;
  version: number;
}

interface DaybookNoteFormProps {
  entryId: string;
  /** The note the entry holds now. */
  initialNote: string;
  /** Reports whether the text differs from the saved note, so the sheet can hold its place. */
  onDirtyChange?: (dirty: boolean) => void;
  /** Reports the note and version the server stored, so the sheet can act on them without a re-read. */
  onSaved?: (saved: DaybookNoteSaved) => void;
  /** The entry's current version, which the save must still match. */
  version: number;
}

/**
 * The administrator's accounting note. It never reaches an employee and raises no changed-after-view
 * warning. The draft survives the entry's version moving on (a Done), so typed text is not lost.
 */
export function DaybookNoteForm({
  entryId,
  initialNote,
  onDirtyChange,
  onSaved,
  version,
}: DaybookNoteFormProps) {
  const userId = useSessionUserId();
  const { mutateAsync: saveNote, isPending: saving } = useSaveDaybookNote(userId);
  const writeFailure = useWriteFailure();
  const [note, setNote] = useState(initialNote);
  const [shownInitial, setShownInitial] = useState(initialNote);
  // A refetched note that differs from the one the draft started from: an untouched draft follows it.
  if (initialNote !== shownInitial) {
    setShownInitial(initialNote);
    if (note === shownInitial) setNote(initialNote);
  }
  // The server trims the note, so a draft that differs only in its spaces is the saved note.
  const dirty = note.trim() !== initialNote;
  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);
  const [error, setError] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);
  const noteId = useId();

  const changeNote = useCallback((event: ChangeEvent<HTMLTextAreaElement>) => {
    setNote(event.target.value);
    setNoteError(null);
  }, []);

  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setError(null);
      const parsed = daybookNoteSchema.safeParse({ note, version });
      if (!parsed.success) {
        setNoteError(parsed.error.issues[0]?.message ?? "Check this note.");
        return;
      }
      try {
        const saved = await saveNote({ entryId, input: parsed.data });
        onSaved?.({ note: parsed.data.note, version: saved.version });
      } catch (cause) {
        const failure = await writeFailure(cause, unknownSaveOutcome, "daybookNote");
        setError(failure.message);
      }
    },
    [entryId, note, onSaved, saveNote, version, writeFailure]
  );

  return (
    <form className="flex min-w-0 flex-col gap-3" onSubmit={submit}>
      <Field data-invalid={noteError !== null}>
        <FieldLabel htmlFor={noteId}>Accounting note</FieldLabel>
        <Textarea
          aria-invalid={noteError !== null}
          id={noteId}
          onChange={changeNote}
          rows={3}
          value={note}
        />
        {noteError ? <FieldError role="alert">{noteError}</FieldError> : null}
      </Field>
      {error ? <FieldError>{error}</FieldError> : null}
      <Button className="self-end" disabled={saving} size="sm" type="submit" variant="outline">
        Save note
      </Button>
    </form>
  );
}
