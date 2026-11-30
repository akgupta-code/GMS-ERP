interface RecordNotesProps {
  notes: string;
}

interface RecordNotesSectionProps {
  notes: string;
}

export function RecordNotes({ notes }: RecordNotesProps) {
  return (
    <p className="wrap-break-word whitespace-pre-wrap rounded-md border border-border bg-muted/40 px-3 py-2.5 text-foreground text-xs leading-relaxed">
      {notes}
    </p>
  );
}

export function RecordNotesSection({ notes }: RecordNotesSectionProps) {
  return (
    <section className="flex flex-col gap-2">
      <h4 className="font-semibold text-sm">Notes</h4>
      <RecordNotes notes={notes} />
    </section>
  );
}
