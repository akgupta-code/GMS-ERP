"use client";

import { type FormEvent, useCallback, useState } from "react";
import { useMasterData } from "@/components/providers/master-data-provider";
import { useRole } from "@/components/providers/role-provider";
import {
  DEFAULT_OPENING_BLOCK_NUMBER,
  QUARRY_OPENING_BLOCK_NUMBER_KEY,
  QUARRY_OPENING_BLOCK_YEAR_KEY,
} from "@/constants/block-numbering";
import { createRecordId } from "@/lib/factory/create-record-id";
import { masterConfig } from "@/lib/masters/master-data";
import type { MasterFormInput } from "@/types/master-form";

export function useMasterRecordForm({
  category,
  record,
  onSave,
  fixedValues,
  colours,
}: MasterFormInput & { colours?: string[] }) {
  const { role } = useRole();
  const source = useMasterData();
  const [values, setValues] = useState<Record<string, string>>(() => {
    if (record) {
      return { ...record.values };
    }
    const newQuarryDefaults: Record<string, string> =
      category === "quarries"
        ? {
            [QUARRY_OPENING_BLOCK_NUMBER_KEY]: String(DEFAULT_OPENING_BLOCK_NUMBER),
            [QUARRY_OPENING_BLOCK_YEAR_KEY]: String(new Date().getFullYear()),
          }
        : {};
    return {
      ...newQuarryDefaults,
      ...Object.fromEntries(
        masterConfig[category].fields
          .filter((field) => field.options?.length === 1)
          .map((field) => [field.key, field.options?.[0] ?? ""])
      ),
      ...fixedValues,
    };
  });
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const inUse = Boolean(record && source.isUsed(category, record));
  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      event.stopPropagation();
      if (role !== "admin" || isSaving) {
        return;
      }
      const nextRecord = {
        id: record?.id ?? createRecordId(),
        values,
        ...(colours ? { colours } : {}),
      };
      setIsSaving(true);
      try {
        const result = await source.saveRecord(category, nextRecord, {
          existing: Boolean(record),
        });
        if ("error" in result) {
          setError(result.error);
          return;
        }
        onSave(result.record);
      } finally {
        setIsSaving(false);
      }
    },
    [category, colours, isSaving, onSave, record, role, source, values]
  );
  const update = useCallback((key: string, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    setError(null);
  }, []);
  const clearError = useCallback(() => setError(null), []);
  return { clearError, error, inUse, isSaving, submit, update, values };
}
