"use client";

import { useCallback, useRef, useState } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { useApplyPowerCostChange } from "@/queries/master-rates/use-apply-power-cost-change";
import { useMasterPeriodOn } from "@/queries/master-rates/use-master-period-on";
import { useMasterRateHistory } from "@/queries/master-rates/use-master-rate-history";
import { usePreviewPowerCostChange } from "@/queries/master-rates/use-preview-power-cost-change";
import type {
  MasterRateError,
  MasterRatePeriod,
  MasterRateSummary,
  PowerCostChangeInput,
} from "@/types/master-rate";
import { errorMessage } from "@/utils/error-message";

/** The history reads key on a kind and an owner; power is one master with no owner to name. */
export const POWER_COST_HISTORY_OWNER = "power";

/** The three inputs a power period holds, as typed. */
export interface PowerCostDraft {
  effectiveOn: string;
  fixedAmount: string;
  productionEstimate: string;
  variableRate: string;
}

/** The typed inputs as a correction of `period`: the id and version it names, the date as typed. */
function editInput(period: MasterRatePeriod, draft: PowerCostDraft): PowerCostChangeInput {
  return {
    action: "edit",
    effectiveOn: draft.effectiveOn || null,
    expectedVersion: period.version,
    fixedAmount: draft.fixedAmount || null,
    periodId: period.id,
    productionEstimate: draft.productionEstimate || null,
    variableRate: draft.variableRate || null,
  };
}

/** The view, or the review of a change, which replaces the editor. */
type PowerCostStep = "view" | "review";

/**
 * What a review is changing: a new period, a correction of one, or the removal of one. The period
 * travels with the mode, so a correction found by date is reviewed even when its page is not loaded.
 */
type PowerCostMode =
  | { action: "add" }
  | { action: "edit"; period: MasterRatePeriod }
  | { action: "remove"; period: MasterRatePeriod };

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

const NO_PERIODS: readonly MasterRatePeriod[] = [];

/**
 * The factory-wide power rate's flow: the history (the latest ten periods, older ones on demand),
 * the preview of the three typed inputs, its review, and the removal of a period. A review replaces
 * the editor, never a dialog. A refused save keeps what was typed, and the next action reads its
 * period again.
 */
export function usePowerCostFlow() {
  const userId = useSessionUserId();
  const history = useMasterRateHistory(userId, "power", POWER_COST_HISTORY_OWNER);
  const findPeriodOn = useMasterPeriodOn(userId, "power", POWER_COST_HISTORY_OWNER);
  const preview = usePreviewPowerCostChange(userId);
  const apply = useApplyPowerCostChange(userId);
  const [step, setStep] = useState<PowerCostStep>("view");
  const [mode, setMode] = useState<PowerCostMode | null>(null);
  const [pending, setPending] = useState<PowerCostChangeInput | null>(null);
  const [summary, setSummary] = useState<MasterRateSummary | null>(null);
  const [error, setError] = useState<MasterRateError | null>(null);
  // Set before the apply starts, so a second click before the re-render cannot send a second apply.
  const applyingRef = useRef(false);
  const previewChange = preview.mutateAsync;
  const applyChange = apply.mutateAsync;
  const periods = history.periods.length > 0 ? history.periods : NO_PERIODS;
  const current = periods.find((period) => period.status === "current") ?? null;
  const next = nextScheduled(periods);

  /** Clears the review and its figures; the editor keeps what was typed. */
  const backToView = useCallback(() => {
    setPending(null);
    setSummary(null);
    setError(null);
    setMode(null);
    setStep("view");
  }, []);

  const refuse = useCallback((refusal: MasterRateError) => {
    setError(refusal);
    return refusal;
  }, []);

  const review = useCallback(
    async (
      input: PowerCostChangeInput,
      nextMode: PowerCostMode
    ): Promise<MasterRateError | null> => {
      setError(null);
      try {
        const result = await previewChange(input);
        setPending(input);
        setSummary(result);
        setMode(nextMode);
        setStep("review");
        return null;
      } catch (cause) {
        return refuse({
          field: null,
          message: errorMessage(cause, "The rate change could not be reviewed."),
        });
      }
    },
    [previewChange, refuse]
  );

  /**
   * The typed inputs as an add: a period that starts on the chosen date is corrected instead, the
   * same rule the other masters use, so a second period on a date is never attempted.
   */
  const reviewAdd = useCallback(
    async (draft: PowerCostDraft): Promise<MasterRateError | null> => {
      let match = periods.find((period) => period.effectiveOn === draft.effectiveOn) ?? null;
      if (match === null && history.hasOlder && draft.effectiveOn !== "") {
        match = await findPeriodOn(draft.effectiveOn);
      }
      if (match === null) {
        return review(
          {
            action: "add",
            effectiveOn: draft.effectiveOn || null,
            expectedVersion: null,
            fixedAmount: draft.fixedAmount || null,
            periodId: null,
            productionEstimate: draft.productionEstimate || null,
            variableRate: draft.variableRate || null,
          },
          { action: "add" }
        );
      }
      return review(editInput(match, draft), { action: "edit", period: match });
    },
    [findPeriodOn, history.hasOlder, periods, review]
  );

  /** The typed inputs as a correction of `period`, named by its id and version so it moves in place. */
  const reviewEdit = useCallback(
    (period: MasterRatePeriod, draft: PowerCostDraft) =>
      review(editInput(period, draft), { action: "edit", period }),
    [review]
  );

  const startRemove = useCallback(
    (period: MasterRatePeriod) =>
      review(
        {
          action: "remove",
          effectiveOn: null,
          expectedVersion: period.version,
          fixedAmount: null,
          periodId: period.id,
          productionEstimate: null,
          variableRate: null,
        },
        { action: "remove", period }
      ),
    [review]
  );

  /**
   * A saved change returns to the view, which re-reads the history. A refused save returns to the
   * editor with its message and drops the preview; the editor keeps what was typed.
   */
  const confirm = useCallback(async (): Promise<boolean> => {
    if (pending === null || summary === null || applyingRef.current) {
      return false;
    }
    applyingRef.current = true;
    setError(null);
    try {
      await applyChange({ ...pending, guard: summary });
      setPending(null);
      setSummary(null);
      setMode(null);
      setStep("view");
      return true;
    } catch (cause) {
      // The guard no longer matches: drop the preview and return to the editor with its message.
      setPending(null);
      setSummary(null);
      setMode(null);
      setStep("view");
      setError({
        field: null,
        message: errorMessage(cause, "The rate change could not be saved."),
      });
      return false;
    } finally {
      applyingRef.current = false;
    }
  }, [applyChange, pending, summary]);

  return {
    applying: apply.isPending,
    backToView,
    confirm,
    current,
    currentRate: current?.rate,
    error,
    findPeriodOn,
    hasOlder: history.hasOlder,
    historyError: history.error,
    historyLoading: history.isPending,
    loadingOlder: history.loadingOlder,
    loadOlder: history.loadOlder,
    mode,
    next,
    periods,
    refetchHistory: history.refetch,
    reportError: refuse,
    reviewAdd,
    reviewEdit,
    reviewing: preview.isPending,
    startRemove,
    step,
    summary,
    total: history.total,
    viewing: step === "view",
  };
}

export type PowerCostFlow = ReturnType<typeof usePowerCostFlow>;
