"use client";

import { MasterRecordField } from "@/components/forms/fields/master-record-field";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { MASTER_LOCK_REASONS } from "@/constants/master-lock-reasons";
import { useMasterRecordForm } from "@/hooks/use-master-record-form";
import { masterConfig } from "@/lib/masters/master-data";
import type { MasterFormInput } from "@/types/master-form";

interface ProcessingLineMasterFormProps extends Omit<MasterFormInput, "category"> {}

export function ProcessingLineMasterForm(props: ProcessingLineMasterFormProps) {
  const { onCancel, onCreateDependency, fixedValues, record } = props;
  const { error, inUse, submit, update, values } = useMasterRecordForm({
    ...props,
    category: "processing",
  });
  const config = masterConfig.processing;
  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <FieldGroup>
          {config.fields.map((field) => (
            <MasterRecordField
              category="processing"
              field={field}
              fixed={Boolean(fixedValues && Object.hasOwn(fixedValues, field.key))}
              key={field.key}
              locked={inUse && field.type !== "number"}
              lockedReason={field.key === "name" ? MASTER_LOCK_REASONS.processing.name : undefined}
              onChange={update}
              onCreateDependency={onCreateDependency}
              value={values[field.key] ?? ""}
            />
          ))}
          {error ? <FieldError role="alert">{error}</FieldError> : null}
        </FieldGroup>
      </div>
      <div className="erp-sheet-form-footer flex justify-end gap-2 border-t bg-card p-5">
        <Button onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <Button type="submit">{record ? "Save changes" : `Add ${config.singular}`}</Button>
      </div>
    </form>
  );
}
