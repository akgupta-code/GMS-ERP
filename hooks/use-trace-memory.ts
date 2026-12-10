"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useRef } from "react";
import { SESSION_STATE_KEYS } from "@/constants/session-state";
import { useSessionState } from "@/hooks/use-session-state";
import {
  isRecordTraceMode,
  isTraceMode,
  recordModeConfig,
  traceModeFromParams,
} from "@/lib/trace/modes";
import {
  DEFAULT_QUARRY_PERIOD,
  quarryPeriodHref,
  quarrySelectionFromParams,
} from "@/lib/trace/quarry-period";
import { TRACE_RECORD_KINDS, TRACE_STAGE_KINDS, TRACE_TRAIL_LIMIT } from "@/lib/trace/record-kinds";
import {
  traceCodeSchema,
  traceModeSchema,
  traceQuarrySchema,
  traceStageSchema,
  traceTrailSchema,
} from "@/lib/validations/session-state";
import type { TraceMode, TraceQuarrySelection } from "@/types/trace";

/** A view the trace can return to: a toggle view's record ("" for none), or a stage record. */
interface TraceView {
  code: string;
  kind: TraceMode;
}

type StageKind = (typeof TRACE_STAGE_KINDS)[number];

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
const EMPTY_TRAIL: TraceView[] = [];
const QUARRY_VIEW: TraceView = { code: "", kind: "quarry" };

function isStageMode(mode: TraceMode): mode is StageKind {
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
 * Keeps the trace page's last view and each view's last selection for the browser session, and the
 * chain of views a stage record was opened from. The URL stays the source of truth: a bare /trace
 * restores the stored view, and an explicit URL updates the memory of its own view. `restoring`
 * holds the page back until that is decided.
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
  const [storedTrail, setStoredTrail] = useSessionState(
    SESSION_STATE_KEYS.traceTrail,
    traceTrailSchema,
    EMPTY_TRAIL
  );

  // Whether this mounted page has shown a view of its own; a stage opened before that came from elsewhere.
  const tracedHere = useRef(false);
  const explicit = TRACE_PARAM_KEYS.some((key) => new URLSearchParams(search).has(key));
  const restorable =
    storedMode !== null && (!isStageMode(storedMode) || storedStage?.kind === storedMode);

  const quarryHref = useCallback(
    () =>
      quarryPeriodHref(storedQuarry?.quarry ?? "", storedQuarry?.period ?? DEFAULT_QUARRY_PERIOD),
    [storedQuarry]
  );

  const hrefForView = useCallback(
    (view: TraceView): string =>
      isRecordTraceMode(view.kind) ? recordModeConfig(view.kind).href(view.code) : quarryHref(),
    [quarryHref]
  );

  const hrefFor = useCallback(
    (mode: TraceMode): string => {
      if (mode === "quarry") return quarryHref();
      if (mode === "block") return recordModeConfig(mode).href(storedBlock);
      if (mode === "lot") return recordModeConfig(mode).href(storedLot);
      return recordModeConfig(mode).href(storedStage?.kind === mode ? storedStage.code : "");
    },
    [quarryHref, storedBlock, storedLot, storedStage]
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
    // A toggle view starts a new chain: nothing is left to return to.
    setStoredTrail(EMPTY_TRAIL);
    tracedHere.current = true;
  }, [
    explicit,
    ready,
    search,
    setStoredBlock,
    setStoredLot,
    setStoredMode,
    setStoredQuarry,
    setStoredTrail,
  ]);

  // The toggle view on screen: a block or lot with its record, or the quarry view.
  const toggleView = (): TraceView => {
    if (storedMode === "block") return { code: storedBlock, kind: "block" };
    if (storedMode === "lot") return { code: storedLot, kind: "lot" };
    return QUARRY_VIEW;
  };

  // The view on screen before a stage opens: the stage itself when one is on screen, else the toggle view.
  const currentView = (): TraceView =>
    storedStage !== null && storedMode === storedStage.kind
      ? { code: storedStage.code, kind: storedStage.kind }
      : toggleView();

  // Runs when the URL changes only: a stage cleared while its URL still carries the stage is not re-stored.
  // A stage opened from another page (no trace view mounted here) returns to the toggle view, as before;
  // one opened from a stage or a toggle view inside this page extends the chain.
  const rememberStage = useEffectEvent((code: string, kind: StageKind, fromTrace: boolean) => {
    if (storedStage?.kind === kind && storedStage.code === code && storedMode === kind) return;
    const trail = fromTrace ? storedTrail : EMPTY_TRAIL;
    const previous = fromTrace ? currentView() : toggleView();
    setStoredTrail([...trail, previous].slice(-TRACE_TRAIL_LIMIT));
    setStoredStage({ code, kind });
    setStoredMode(kind);
  });

  useEffect(() => {
    if (!(ready && explicit)) return;
    const params = new URLSearchParams(search);
    const { code, mode } = traceModeFromParams(params);
    if (!(isStageMode(mode) && code !== "" && traceCodeSchema.safeParse(code).success)) return;
    rememberStage(code, mode, tracedHere.current);
    tracedHere.current = true;
  }, [explicit, ready, search]);

  /**
   * Leaves the stage: the last view it was opened from becomes the stage again (a stage) or the
   * toggle view on screen. Returns the address to show.
   */
  const clearStage = useCallback((): string => {
    const top = storedTrail.at(-1) ?? QUARRY_VIEW;
    setStoredTrail(storedTrail.slice(0, -1));
    if (isStageMode(top.kind) && top.code !== "") {
      setStoredStage({ code: top.code, kind: top.kind });
    } else {
      setStoredStage(null);
      if (top.kind === "block") setStoredBlock(top.code);
      if (top.kind === "lot") setStoredLot(top.code);
    }
    setStoredMode(top.kind);
    return hrefForView(top);
  }, [
    hrefForView,
    setStoredBlock,
    setStoredLot,
    setStoredMode,
    setStoredStage,
    setStoredTrail,
    storedTrail,
  ]);

  return {
    clearStage,
    hrefFor,
    restoring: !ready || restoreHref !== null,
    /** The page is restoring a remembered quarry view, so only that view's skeleton may show. */
    restoringQuarry: ready && restoreHref !== null && storedMode === "quarry",
  };
}
