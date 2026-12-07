"use client";

import {
  createContext,
  Fragment,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import { DiscardFormDraftDialog } from "@/components/modals/discard-form-draft-dialog";
import { useRole } from "@/components/providers/role-provider";
import { FormDraftNotice } from "@/components/shared/form-draft-notice";
import { Button } from "@/components/ui/button";
import { FORM_DRAFT_STORAGE_ERRORS } from "@/constants/form-drafts";
import { createRecordId } from "@/lib/factory/create-record-id";
import type { FactoryDraft, FactoryRecords } from "@/lib/factory/factory-operations";
import { createEmptyMasterData } from "@/lib/masters/master-data";
import {
  discardFormDraft,
  retryFormDraftPersistence,
  saveFormDraft,
  useFormDrafts,
} from "@/lib/stores/form-drafts";
import type { FormDraftEntry, FormDraftSection } from "@/lib/validations/form-drafts";
import type { SaleBooking } from "@/types/sale-booking";
import {
  findLatestFormDraft,
  formDraftAvailabilityWarning,
  formDraftResumeError,
  formDraftSourceSnapshot,
  rebaseFormDraft,
  resumedFormDraft,
} from "@/utils/form-drafts";

interface FormDraftContextValue {
  complete: () => void;
  id: string;
  initialDraft?: FactoryDraft;
  interruption: ReactNode;
  messages: ReactNode;
  requestCancel: () => void;
  save: (draft: FactoryDraft) => void;
}

export const FormDraftContext = createContext<FormDraftContextValue | null>(null);

/**
 * A new draft defaults no master-backed field — no quarry, carrier or machine is preselected — so
 * a recovered draft needs no master list to fill the defaults it lacks.
 */
const EMPTY_MASTER = createEmptyMasterData();

/** The booking-side facts a bounded booking context carries instead of the whole list. */
export interface BookingDraftFacts {
  /** The recovered draft's own booking, when the read returned it. */
  booking?: SaleBooking;
  /** The read's `BKG-n`, so a resumed create keeps its number. */
  nextReference?: string;
  /** The slab codes another active booking reserves, for the availability warning. */
  reservedSlabIds?: readonly string[];
}

interface FormDraftProviderProps {
  baseRevision?: number;
  /** The booking form's own facts; other sections pass none. */
  bookingFacts?: BookingDraftFacts;
  children: ReactNode;
  enabled: boolean;
  onExit: () => void;
  onResume: (entry: FormDraftEntry) => void;
  records: FactoryRecords;
  recoveryId?: string;
  section: FormDraftSection;
  sourceDraft?: FactoryDraft;
}

export function FormDraftProvider(props: FormDraftProviderProps) {
  if (!props.enabled) return props.children;
  return <ActiveFormDraftProvider {...props} />;
}

interface ActiveFormDraftProviderProps extends FormDraftProviderProps {}

function ActiveFormDraftProvider({
  baseRevision,
  bookingFacts,
  children,
  onExit,
  onResume,
  records,
  recoveryId,
  section,
  sourceDraft,
}: ActiveFormDraftProviderProps) {
  const { role } = useRole();
  const storageError = useFormDrafts((state) => state.storageError);
  const [existing, setExisting] = useState(() =>
    findLatestFormDraft(useFormDrafts.getState().entries, { role, section })
  );
  const [recovered] = useState(() => {
    const resumed = resumedFormDraft(useFormDrafts.getState().entries, {
      recoveryId,
      role,
      section,
    });
    return resumed
      ? rebaseFormDraft(resumed, records, EMPTY_MASTER, bookingFacts?.nextReference)
      : undefined;
  });
  const blockingDraft = existing && !recovered ? existing : undefined;
  const [id] = useState(() => recovered?.id ?? createRecordId());
  const currentEntry = useFormDrafts((state) => state.entries.find((entry) => entry.id === id));
  const [saved, setSaved] = useState(Boolean(recovered));
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [discardFailed, setDiscardFailed] = useState(false);
  const [formVersion, setFormVersion] = useState(0);
  const finished = useRef<boolean>(false);
  const resumeError = recovered
    ? formDraftResumeError(recovered, records, bookingFacts?.booking)
    : null;
  const availabilityEntry = currentEntry ?? recovered;
  const availabilityWarning = availabilityEntry
    ? formDraftAvailabilityWarning(
        availabilityEntry,
        records,
        bookingFacts?.reservedSlabIds === undefined
          ? undefined
          : new Set(bookingFacts.reservedSlabIds)
      )
    : null;
  const save = useCallback(
    (draft: FactoryDraft) => {
      if (finished.current) return;
      saveFormDraft({
        baseRevision: recovered?.baseRevision ?? baseRevision,
        draft,
        id,
        role,
        section,
        sourceId: recovered?.sourceId ?? sourceDraft?.id,
        sourceSnapshot:
          recovered?.sourceSnapshot ??
          (sourceDraft ? formDraftSourceSnapshot(sourceDraft) : undefined),
        updatedAt: new Date().toISOString(),
      });
      setSaved(true);
    },
    [baseRevision, id, recovered, role, section, sourceDraft]
  );
  const complete = useCallback(() => {
    finished.current = true;
    discardFormDraft(id);
  }, [id]);
  const requestCancel = useCallback(() => {
    if (saved || blockingDraft) setConfirmDiscard(true);
    else onExit();
  }, [blockingDraft, onExit, saved]);
  const resume = useCallback(() => {
    if (blockingDraft) onResume(blockingDraft);
  }, [blockingDraft, onResume]);
  const discard = useCallback(() => {
    if (!discardFormDraft(blockingDraft?.id ?? id)) {
      setDiscardFailed(true);
      return;
    }
    if (blockingDraft) {
      setExisting(undefined);
      setFormVersion((version) => version + 1);
      setConfirmDiscard(false);
      setDiscardFailed(false);
      return;
    }
    finished.current = true;
    onExit();
  }, [blockingDraft, id, onExit]);
  const interruption = useMemo(() => {
    if (blockingDraft)
      return (
        <FormDraftNotice
          discardLabel="Discard and start new"
          entry={blockingDraft}
          onDiscard={requestCancel}
          onResume={resume}
        />
      );
    if (resumeError)
      return (
        <div className="flex flex-col items-start gap-4">
          <p role="alert">{resumeError}</p>
          <Button onClick={requestCancel} type="button" variant="destructive">
            Discard draft
          </Button>
        </div>
      );
    return null;
  }, [blockingDraft, requestCancel, resume, resumeError]);
  const messages = useMemo(() => {
    if (!(availabilityWarning || storageError)) return null;
    return (
      <>
        {!blockingDraft && Boolean(availabilityWarning) && (
          <p role="alert">{availabilityWarning}</p>
        )}
        {storageError && (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-destructive text-xs" role="alert">
              {FORM_DRAFT_STORAGE_ERRORS[storageError]}
            </p>
            <Button onClick={retryFormDraftPersistence} size="sm" type="button" variant="outline">
              Retry draft save
            </Button>
          </div>
        )}
      </>
    );
  }, [availabilityWarning, blockingDraft, storageError]);
  const value = useMemo(
    () => ({
      complete,
      id,
      initialDraft: recovered?.draft,
      interruption,
      messages,
      requestCancel,
      save,
    }),
    [complete, id, interruption, messages, recovered, requestCancel, save]
  );
  return (
    <FormDraftContext value={value}>
      <Fragment key={formVersion}>{children}</Fragment>
      <DiscardFormDraftDialog
        discardLabel={blockingDraft ? "Discard draft and start new" : "Discard draft"}
        error={
          discardFailed
            ? "The draft could not be removed from browser storage. Retry before closing this tab."
            : undefined
        }
        onDiscard={discard}
        onOpenChange={setConfirmDiscard}
        open={confirmDiscard}
      />
    </FormDraftContext>
  );
}
