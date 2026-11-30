import type { ChangeEvent } from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { FACTORY_NOTES_MAX_LENGTH, FACTORY_NOTES_ROWS } from "@/constants/factory-form";

interface NotesFieldProps {
  className?: string;
  id: string;
  onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
  value: string;
}

export function NotesField({ className, id, onChange, value }: NotesFieldProps) {
  return (
    <Field className={className}>
      <FieldLabel htmlFor={id}>Notes (optional)</FieldLabel>
      <Textarea
        id={id}
        maxLength={FACTORY_NOTES_MAX_LENGTH}
        onChange={onChange}
        rows={FACTORY_NOTES_ROWS}
        value={value}
      />
    </Field>
  );
}
