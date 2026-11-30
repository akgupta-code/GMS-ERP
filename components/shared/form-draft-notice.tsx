"use client";

import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { FormDraftEntry } from "@/lib/validations/form-drafts";

interface FormDraftNoticeProps {
  discardLabel?: string;
  entry: FormDraftEntry;
  onDiscard: () => void;
  onResume: () => void;
}

export function FormDraftNotice({
  discardLabel = "Discard",
  entry,
  onDiscard,
  onResume,
}: FormDraftNoticeProps) {
  return (
    <Alert
      aria-label="Unfinished draft"
      className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-3"
      role="region"
    >
      <AlertTitle className="flex items-center gap-2">
        <span>Draft</span>
        <code className="font-mono">{formatFactoryCode(entry.draft.id) || "New entry"}</code>
      </AlertTitle>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <Button onClick={onDiscard} size="sm" type="button" variant="outline">
          {discardLabel}
        </Button>
        <Button onClick={onResume} size="sm" type="button">
          Resume
        </Button>
      </div>
    </Alert>
  );
}
