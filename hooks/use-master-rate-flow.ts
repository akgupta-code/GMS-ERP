"use client";

import { useCallback, useState } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { useMasterRateChange } from "@/hooks/use-master-rate-change";
import { useMasterPeriodOn } from "@/queries/master-rates/use-master-period-on";
import { useMasterRateHistory } from "@/queries/master-rates/use-master-rate-history";
import type {
  MasterRateChangeInput,
  MasterRateError,
  MasterRatePeriod,
  RatedMasterKind,
} from "@/types/master-rate";

/** The view, or the review of a change, which replaces the sheet's rate area. */
type MasterRateStep = "view" | "review";

/**
 * What a review is changing: a new period, a correction of one, or the removal of one. The period
 * travels with the mode, so a correction found by date is reviewed even when its page is not loaded.
 */
type MasterRateMode =
  | { action: "add" }
  | { action: "edit"; period: MasterRatePeriod }
  | { action: "remove"; period: MasterRatePeriod };

interface MasterRateDraft {
  effectiveOn: string;
  rate: string;
}

interface UseMasterRateFlowInput {
  kind: RatedMasterKind;
  /** The master's id. Empty while the form creates a master, which reads no rates. */
  ownerId: string;
  /** The rate field's label, e.g. "Cost / sq. ft. (₹)". */
  rateLabel: string;
  /** The rate on the master row, shown until the history has loaded. */
  savedRate: string | undefined;
}

const NO_PERIODS: readonly MasterRatePeriod[] = [];

/** The scheduled period that starts first, if any. */
function nextScheduled(periods: readonly MasterRatePeriod[]): MasterRatePeriod | null {
  let next: MasterRatePeriod | null = null;
  for (const period of periods) {
    if (period.status === "scheduled" && (next === null || period.effectiveOn < next.effectiveOn)) {
      next = period;
    }
  }
  return next;
}

/**
 * One rated master's rate flow: the history (the latest ten periods, older ones on demand), the
 * preview of a typed rate, its review, and the removal of a period. A review replaces the rate area,
 * never a dialog. A refused save keeps what was typed, and the next action reads its period again.
 */
export function useMasterRateFlow({ kind, ownerId, rateLabel, savedRate }: UseMasterRateFlowInput) {
  const userId = useSessionUserId();
  const history = useMasterRateHistory(userId, kind, ownerId);
  const findPeriodOn = useMasterPeriodOn(userId, kind, ownerId);
  const change = useMasterRateChange(kind, ownerId);
  const {
    applying,
    cancel,
    clearError,
    confirm,
    error,
    reviewChange,
    reportError,
    reviewing,
    summary,
  } = change;
  const [step, setStep] = useState<MasterRateStep>("view");
  const [mode, setMode] = useState<MasterRateMode | null>(null);
  // The review belongs to the form's own rate (true) or to a removal (false).
  const [formReview, setFormReview] = useState(false);
  const periods = history.periods.length > 0 ? history.periods : NO_PERIODS;
  const current = periods.find((period) => period.status === "current") ?? null;
  const next = nextScheduled(periods);

  const startRemove = useCallback(
    async (period: MasterRatePeriod) => {
      clearError();
      setFormReview(false);
      setMode({ action: "remove", period });
      const refusal = await reviewChange({
        action: "remove",
        effectiveOn: null,
        expectedVersion: period.version,
        periodId: period.id,
        rate: null,
      });
      if (refusal === null) {
        setStep("review");
      }
    },
    [clearError, reviewChange]
  );

  /**
   * The form's typed rate, previewed for a save. `period` is the period that starts on the chosen
   * date, if one does: the change corrects it. Otherwise a new period starts on that date. Returns
   * the refusal, or null when the review is ready.
   */
  const reviewTypedRate = useCallback(
    async (
      candidate: MasterRateDraft,
      period: MasterRatePeriod | null
    ): Promise<MasterRateError | null> => {
      setFormReview(true);
      setMode(period === null ? { action: "add" } : { action: "edit", period });
      const input: MasterRateChangeInput =
        period === null
          ? {
              action: "add",
              effectiveOn: candidate.effectiveOn || null,
              expectedVersion: null,
              periodId: null,
              rate: candidate.rate || null,
            }
          : {
              action: "edit",
              effectiveOn: period.effectiveOn,
              expectedVersion: period.version,
              periodId: period.id,
              rate: candidate.rate || null,
            };
      const refusal = await reviewChange(input);
      if (refusal === null) {
        setStep("review");
      }
      return refusal;
    },
    [reviewChange]
  );

  const backToView = useCallback(() => {
    cancel();
    clearError();
    setMode(null);
    setFormReview(false);
    setStep("view");
  }, [cancel, clearError]);

  /**
   * A saved change returns to the view, which re-reads the history. A refused save returns to the view
   * with its message; the form keeps what was typed.
   */
  const confirmChange = useCallback(async () => {
    const saved = await confirm();
    setStep("view");
    if (saved) {
      setMode(null);
      setFormReview(false);
    }
    return saved;
  }, [confirm]);

  return {
    applying,
    backToView,
    confirm: confirmChange,
    current,
    currentAmount: current?.rate ?? savedRate,
    error,
    findPeriodOn,
    formReview,
    hasOlder: history.hasOlder,
    historyError: history.error,
    historyLoading: history.isPending && ownerId !== "",
    kind,
    loadingOlder: history.loadingOlder,
    loadOlder: history.loadOlder,
    mode,
    next,
    periods,
    rateLabel,
    refetchHistory: history.refetch,
    reportError,
    reviewing,
    reviewTypedRate,
    startRemove,
    step,
    summary,
    total: history.total,
    viewing: step === "view",
  };
}

export type MasterRateFlow = ReturnType<typeof useMasterRateFlow>;
