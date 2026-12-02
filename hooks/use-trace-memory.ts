"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent } from "react";
import { SESSION_STATE_KEYS } from "@/constants/session-state";
import { useSessionState } from "@/hooks/use-session-state";
import {
  DEFAULT_TRACE_MODE,
  isTraceMode,
  recordModeConfig,
  traceModeFromParams,
} from "@/lib/trace/modes";
import {
  DEFAULT_QUARRY_PERIOD,
  quarryPeriodHref,
  quarrySelectionFromParams,
} from "@/lib/trace/quarry-period";
import { TRACE_RECORD_KINDS, TRACE_STAGE_KINDS } from "@/lib/trace/record-kinds";
import {
  traceCodeSchema,
  traceModeSchema,
  traceQuarrySchema,
  traceStageSchema,
} from "@/lib/validations/session-state";
import type { TraceMode, TraceQuarrySelection } from "@/types/trace";

const TRACE_PARAM_KEYS = [
  "mode",
  "quarry",
  "period",
  "from",
  "to",
  ...TRACE_RECORD_KINDS.map((kind) => recordModeConfig(kind).param),
];
const STORED_MODE_SCHEMA = traceModeSchema.nullable();
const STORED_QUARRY_SCHEMA = traceQuarrySchema.nullable();
const STORED_STAGE_SCHEMA = traceStageSchema.nullable();

function isStageMode(mode: TraceMode): mode is (typeof TRACE_STAGE_KINDS)[number] {
  return (TRACE_STAGE_KINDS as readonly string[]).includes(mode);
}

/** The quarry selection a URL carries, when it is a valid one to remember. */
function quarryToRemember(params: URLSearchParams): TraceQuarrySelection | null {
  const selection = traceQuarrySchema.safeParse(quarrySelectionFromParams(params));
  return selection.success ? selection.data : null;
}

/** Whether an explicit URL's view is one the memory may keep: a valid mode and a valid selection. */
function isRememberable(params: URLSearchParams, mode: TraceMode, code: string): boolean {
  const rawMode = params.get("mode");
  if (rawMode !== null && !isTraceMode(rawMode)) return false;
  if (mode === "quarry") return quarryToRemember(params) !== null;
  return traceCodeSchema.safeParse(code).success;
}

/**
 * Keeps the trace page's last view and each view's last selection for the browser session,
 * including the last stage trace and the toggle view its clear returns to. The URL stays the source
 * of truth: a bare /trace restores the stored view, and an explicit URL updates the memory of its
 * own view. `restoring` holds the page back until that is decided.
 */
export function useTraceMemory(search: string) {
  const router = useRouter();
  const [storedMode, setStoredMode, ready] = useSessionState(
    SESSION_STATE_KEYS.traceMode,
    STORED_MODE_SCHEMA,
    null
  );
  const [storedBlock, setStoredBlock] = useSessionState(
    SESSION_STATE_KEYS.traceBlock,
    traceCodeSchema,
    ""
  );
  const [storedLot, setStoredLot] = useSessionState(
    SESSION_STATE_KEYS.traceLot,
    traceCodeSchema,
    ""
  );
  const [storedQuarry, setStoredQuarry] = useSessionState(
    SESSION_STATE_KEYS.traceQuarry,
    STORED_QUARRY_SCHEMA,
    null
  );
  const [storedStage, setStoredStage] = useSessionState(
    SESSION_STATE_KEYS.traceStage,
    STORED_STAGE_SCHEMA,
    null
  );

  const explicit = TRACE_PARAM_KEYS.some((key) => new URLSearchParams(search).has(key));
  const restorable =
    storedMode !== null && (!isStageMode(storedMode) || storedStage?.kind === storedMode);

  const hrefFor = useCallback(
    (mode: TraceMode): string => {
      if (mode === "quarry") {
        return quarryPeriodHref(
          storedQuarry?.quarry ?? "",
          storedQuarry?.period ?? DEFAULT_QUARRY_PERIOD
        );
      }
      if (mode === "block") return recordModeConfig(mode).href(storedBlock);
      if (mode === "lot") return recordModeConfig(mode).href(storedLot);
      return recordModeConfig(mode).href(storedStage?.kind === mode ? storedStage.code : "");
    },
    [storedBlock, storedLot, storedQuarry, storedStage]
  );

  const restoreHref =
    ready && !explicit && restorable && storedMode !== null ? hrefFor(storedMode) : null;

  useEffect(() => {
    if (restoreHref !== null) router.replace(restoreHref, { scroll: false });
  }, [restoreHref, router]);

  useEffect(() => {
    if (!(ready && explicit)) return;
    const params = new URLSearchParams(search);
    const { code, mode } = traceModeFromParams(params);
    if (isStageMode(mode) || !isRememberable(params, mode, code)) return;
    if (mode === "quarry") setStoredQuarry(quarryToRemember(params));
    else if (mode === "block") setStoredBlock(code);
    else setStoredLot(code);
    setStoredMode(mode);
  }, [explicit, ready, search, setStoredBlock, setStoredLot, setStoredMode, setStoredQuarry]);

  // Runs when the URL changes only: a stage cleared while its URL still carries the stage is not re-stored.
  const rememberStage = useEffectEvent((code: string, kind: (typeof TRACE_STAGE_KINDS)[number]) => {
    const returnMode =
      storedMode !== null && isTraceMode(storedMode)
        ? storedMode
        : (storedStage?.returnMode ?? DEFAULT_TRACE_MODE);
    const unchanged =
      storedMode === kind &&
      storedStage?.kind === kind &&
      storedStage.code === code &&
      storedStage.returnMode === returnMode;
    if (unchanged) return;
    setStoredStage({ code, kind, returnMode });
    setStoredMode(kind);
  });

  useEffect(() => {
    if (!(ready && explicit)) return;
    const params = new URLSearchParams(search);
    const { code, mode } = traceModeFromParams(params);
    if (!(isStageMode(mode) && code !== "" && traceCodeSchema.safeParse(code).success)) return;
    rememberStage(code, mode);
  }, [explicit, ready, search]);

  const clearStage = useCallback(() => {
    if (storedStage === null) return;
    setStoredMode(storedStage.returnMode);
    setStoredStage(null);
  }, [setStoredMode, setStoredStage, storedStage]);

  return {
    clearStage,
    hrefFor,
    restoring: !ready || restoreHref !== null,
    stageReturnMode: storedStage?.returnMode ?? DEFAULT_TRACE_MODE,
    stageStored: storedStage,
  };
}
