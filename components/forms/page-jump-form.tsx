"use client";

import { type FormEvent, useId } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function PageJumpForm({
  page,
  totalPages,
  onSubmit,
}: {
  page: number;
  totalPages: number;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const pageInputId = useId();
  const pageTotalId = useId();

  return (
    <form aria-label="Go to page" className="w-fit" onSubmit={onSubmit}>
      {/* This compact group sizes to its contents rather than acting as a size container. */}
      <FieldGroup className="w-auto" style={{ containerType: "normal" }}>
        <Field className="w-auto *:data-[slot=field-label]:flex-none" orientation="horizontal">
          <FieldLabel htmlFor={pageInputId}>Page</FieldLabel>
          <Input
            aria-describedby={pageTotalId}
            className="w-16 shrink-0"
            defaultValue={page}
            id={pageInputId}
            inputMode="numeric"
            max={totalPages}
            min={1}
            name="page"
            required
            step={1}
            type="number"
          />
          <span className="shrink-0 whitespace-nowrap text-muted-foreground" id={pageTotalId}>
            of {totalPages}
          </span>
          <Button type="submit" variant="outline">
            Go
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
}
