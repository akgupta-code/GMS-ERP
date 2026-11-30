/**
 * One page of a picker read: the rows the page returned and the number of rows the search
 * matches in total, so the picker knows whether another page exists.
 */
export interface PagedOptions<T> {
  rows: T[];
  total: number;
}
