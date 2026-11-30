"use client";

import type { UseQueryResult } from "@tanstack/react-query";

interface RecordDetailViewInput<TDetail, TView> {
  /** The table row's own view, built when the row was mapped; absent for a row-less open. */
  preview: TView | undefined;
  /** The record's detail read. The sheet keeps rendering it; this hook only chooses what paints. */
  query: UseQueryResult<TDetail>;
  /** The same view, built from the detail read. */
  toView: (detail: TDetail) => TView;
}

/**
 * The details sheet's one view: the row's preview until the record's own read lands, then the
 * read's view. `undefined` means neither is available yet, so the sheet paints its skeleton body.
 * A failed read leaves the preview (or the skeleton) in place, as the sheets show no error copy.
 */
export function useRecordDetailView<TDetail, TView>({
  preview,
  query,
  toView,
}: RecordDetailViewInput<TDetail, TView>): TView | undefined {
  return query.data === undefined ? preview : toView(query.data);
}
