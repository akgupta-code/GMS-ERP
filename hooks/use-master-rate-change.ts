"use client";

import { useCallback, useRef, useState } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { MASTER_RATE_EMPTY_MESSAGES, RATE_DATE_EMPTY_MESSAGE } from "@/constants/master-rates";
import { masterRateChangeSchema } from "@/lib/validations/master-rate";
import { useApplyMasterRateChange } from "@/queries/master-rates/use-apply-master-rate-change";
import { usePreviewMasterRateChange } from "@/queries/master-rates/use-preview-master-rate-change";
import type {
  MasterRateChangeInput,
  MasterRateError,
  MasterRateField,
  MasterRateSummary,
  RatedMasterKind,
} from "@/types/master-rate";
import { errorMessage } from "@/utils/error-message";

interface PendingRateChange {
  input: MasterRateChangeInput;
  summary: MasterRateSummary;
}

/** An empty date or amount, worded for the field. The schema's own messages cover the rest. */
function emptyInputError(
  kind: RatedMasterKind,
  input: MasterRateChangeInput
): MasterRateError | null {
  if (input.action === "remove") {
    return null;
  }
  if (!input.effectiveOn) {
    return { field: "effectiveOn", message: RATE_DATE_EMPTY_MESSAGE };
  }
  if (!input.rate) {
    return { field: "rate", message: MASTER_RATE_EMPTY_MESSAGES[kind] };
  }
  return null;
}

/** The rate field a schema issue's path names; any other path marks the whole change. */
function issueField(path: readonly PropertyKey[]): MasterRateField | null {
  const [name] = path;
  return name === "effectiveOn" || name === "rate" ? name : null;
}

/**
 * One master's rate change, from review to save. `reviewChange` checks the input with the shared
 * schema and previews it, and returns the refusal (null when the preview is ready). The preview
 * waits in `summary` until `confirm` saves it, guarded by that same summary. A refused save drops
 * the preview, so the admin must review again.
 */
export function useMasterRateChange(kind: RatedMasterKind, ownerId: string) {
  const userId = useSessionUserId();
  const preview = usePreviewMasterRateChange(userId);
  const apply = useApplyMasterRateChange(userId);
  const [pending, setPending] = useState<PendingRateChange | null>(null);
  const [error, setError] = useState<MasterRateError | null>(null);
  // Set before the apply starts, so a second click before the re-render cannot send a second apply.
  const applyingRef = useRef(false);
  const previewChange = preview.mutateAsync;
  const applyChange = apply.mutateAsync;

  const reviewChange = useCallback(
    async (input: MasterRateChangeInput): Promise<MasterRateError | null> => {
      setError(null);
      const empty = emptyInputError(kind, input);
      if (empty) {
        setError(empty);
        return empty;
      }
      const parsed = masterRateChangeSchema(kind).safeParse(input);
      if (!parsed.success) {
        const [issue] = parsed.error.issues;
        const refusal: MasterRateError = {
          field: issue ? issueField(issue.path) : null,
          message: issue?.message ?? "Check the rate change and try again.",
        };
        setError(refusal);
        return refusal;
      }
      try {
        const summary = await previewChange({ input: parsed.data, kind, ownerId });
        setPending({ input: parsed.data, summary });
        return null;
      } catch (cause) {
        const refusal: MasterRateError = {
          field: null,
          message: errorMessage(cause, "The rate change could not be reviewed."),
        };
        setError(refusal);
        return refusal;
      }
    },
    [kind, ownerId, previewChange]
  );

  const confirm = useCallback(async (): Promise<boolean> => {
    if (pending === null || applyingRef.current) {
      return false;
    }
    applyingRef.current = true;
    setError(null);
    try {
      await applyChange({
        input: { ...pending.input, guard: pending.summary },
        kind,
        ownerId,
      });
      setPending(null);
      return true;
    } catch (cause) {
      setPending(null);
      setError({
        field: null,
        message: errorMessage(cause, "The rate change could not be saved."),
      });
      return false;
    } finally {
      applyingRef.current = false;
    }
  }, [applyChange, kind, ownerId, pending]);

  const cancel = useCallback(() => setPending(null), []);
  const clearError = useCallback(() => setError(null), []);
  const reportError = useCallback((refusal: MasterRateError) => setError(refusal), []);

  return {
    applying: apply.isPending,
    cancel,
    clearError,
    confirm,
    error,
    reportError,
    reviewChange,
    reviewing: preview.isPending,
    summary: pending?.summary ?? null,
  };
}
