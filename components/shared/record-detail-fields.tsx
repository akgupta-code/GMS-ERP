import { RecordNotes } from "@/components/shared/record-notes";

interface RecordDetailFieldsProps {
  fields: string[][];
  notes?: string;
}

export function RecordDetailFields({ fields, notes }: RecordDetailFieldsProps) {
  return (
    <dl className="flex flex-col gap-5 text-xs">
      {fields.map(([label, value]) => (
        <div className="flex flex-col gap-1.5" key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="wrap-break-word">{value}</dd>
        </div>
      ))}
      {Boolean(notes) && (
        <div className="flex flex-col gap-1.5">
          <dt className="text-muted-foreground">Notes</dt>
          <dd>
            <RecordNotes notes={notes ?? ""} />
          </dd>
        </div>
      )}
    </dl>
  );
}
