"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { type SetStateAction, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { replacePageUrl } from "@/hooks/use-mobile-back-navigation";
import {
  type DaybookHistoryUrlState,
  parseDaybookFeedParams,
  parseDaybookHistoryParams,
  writeDaybookFeedParams,
  writeDaybookHistoryParams,
} from "@/lib/daybook/filter-params";
import type { DaybookFeedFilters } from "@/types/daybook";

interface DaybookParamCodec<T> {
  parse: (params: URLSearchParams) => T;
  /** `base` with this screen's keys replaced by `value`; every other key is kept. */
  write: (base: URLSearchParams, value: T) => URLSearchParams;
}

/**
 * A screen's search and filters, held in the URL: read on first paint, written back with
 * `replaceState` so no history entry is added, and re-read when the URL changes without this hook's
 * write (Back, Forward or a hand-edited link).
 */
function useDaybookParamState<T>(codec: DaybookParamCodec<T>) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const appliedQuery = searchParams.toString();
  const [value, setValue] = useState<T>(() => codec.parse(new URLSearchParams(appliedQuery)));
  const valueRef = useRef(value);
  const lastQuery = useRef(appliedQuery);
  const appliedCodec = useRef(codec);

  // A codec whose rules changed (the role arrived after first paint) re-reads the URL even when
  // this hook wrote it, because its attention rule is different now.
  useEffect(() => {
    const codecChanged = appliedCodec.current !== codec;
    appliedCodec.current = codec;
    if (!codecChanged && appliedQuery === lastQuery.current) return;
    lastQuery.current = appliedQuery;
    const next = codec.parse(new URLSearchParams(appliedQuery));
    const signature = (current: T) => codec.write(new URLSearchParams(), current).toString();
    if (!codecChanged && signature(next) === signature(valueRef.current)) return;
    valueRef.current = next;
    setValue(next);
  }, [appliedQuery, codec]);

  const update = useCallback(
    (action: SetStateAction<T>) => {
      const next =
        typeof action === "function" ? (action as (current: T) => T)(valueRef.current) : action;
      valueRef.current = next;
      setValue(next);
      // Every key outside this codec, `entry` included, is kept from the live address.
      const query = codec.write(new URLSearchParams(window.location.search), next).toString();
      lastQuery.current = query;
      replacePageUrl(query ? `${pathname}?${query}` : pathname);
    },
    [codec, pathname]
  );

  return [value, update] as const;
}

/**
 * The feed's search and filters. `isAdmin` decides whether `attention` is read and written, because
 * the API refuses it for an employee.
 */
export function useDaybookFeedFilters(isAdmin: boolean) {
  const codec = useMemo<DaybookParamCodec<DaybookFeedFilters>>(
    () => ({
      parse: (params) => parseDaybookFeedParams(params, isAdmin),
      write: (base, value) => writeDaybookFeedParams(base, value, isAdmin),
    }),
    [isAdmin]
  );
  return useDaybookParamState(codec);
}

const DAYBOOK_HISTORY_CODEC: DaybookParamCodec<DaybookHistoryUrlState> = {
  parse: parseDaybookHistoryParams,
  write: writeDaybookHistoryParams,
};

/** History's search, filters and page. */
export function useDaybookHistoryFilters() {
  return useDaybookParamState(DAYBOOK_HISTORY_CODEC);
}
