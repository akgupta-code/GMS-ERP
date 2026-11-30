"use client";

import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { DiscardFormDraftDialog } from "@/components/modals/discard-form-draft-dialog";
import { useRole } from "@/components/providers/role-provider";
import { FormDraftNotice } from "@/components/shared/form-draft-notice";
import { Button } from "@/components/ui/button";
import { FORM_DRAFT_STORAGE_ERRORS } from "@/constants/form-drafts";
import type { WorkspaceSection } from "@/lib/shell/workspace";
import {
  discardFormDraft,
  retryFormDraftPersistence,
  useFormDrafts,
} from "@/lib/stores/form-drafts";
import type { FormDraftEntry } from "@/lib/validations/form-drafts";
import { findLatestFormDraft } from "@/utils/form-drafts";

const FormDraftWorkspaceContext = createContext<ReactNode>(null);

export function FormDraftWorkspaceNotice() {
  return useContext(FormDraftWorkspaceContext);
}

interface FormDraftWorkspaceProps {
  children: ReactNode;
  enabled: boolean;
  onResume: (entry: FormDraftEntry) => void;
  section: WorkspaceSection;
}

export function FormDraftWorkspace({
  children,
  enabled,
  onResume,
  section,
}: FormDraftWorkspaceProps) {
  const { role } = useRole();
  const entries = useFormDrafts((state) => state.entries);
  const storageError = useFormDrafts((state) => state.storageError);
  const draft = findLatestFormDraft(entries, { role, section });
  const [discarding, setDiscarding] = useState<FormDraftEntry | null>(null);
  const [discardError, setDiscardError] = useState(false);
  const resume = useCallback(() => {
    if (draft) onResume(draft);
  }, [draft, onResume]);
  const requestDiscard = useCallback(() => {
    setDiscarding(draft ?? null);
    setDiscardError(false);
  }, [draft]);
  const changeDiscardOpen = useCallback((open: boolean) => {
    if (!open) setDiscarding(null);
  }, []);
  const discard = useCallback(() => {
    if (!discarding) return;
    if (!discardFormDraft(discarding.id)) {
      setDiscardError(true);
      return;
    }
    setDiscarding(null);
  }, [discarding]);
  const notice = useMemo(() => {
    if (!(draft || storageError)) return null;
    return (
      <>
        {draft && <FormDraftNotice entry={draft} onDiscard={requestDiscard} onResume={resume} />}
        {storageError && (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-destructive" role="alert">
              {FORM_DRAFT_STORAGE_ERRORS[storageError]}
            </p>
            <Button onClick={retryFormDraftPersistence} size="sm" type="button" variant="outline">
              Retry draft save
            </Button>
          </div>
        )}
      </>
    );
  }, [draft, requestDiscard, resume, storageError]);
  if (!enabled || section === "masters" || section === "scrap") return children;
  return (
    <FormDraftWorkspaceContext value={notice}>
      {children}
      <DiscardFormDraftDialog
        error={
          discardError
            ? "The draft could not be removed from browser storage. Retry before closing this tab."
            : undefined
        }
        onDiscard={discard}
        onOpenChange={changeDiscardOpen}
        open={discarding !== null}
      />
    </FormDraftWorkspaceContext>
  );
}
