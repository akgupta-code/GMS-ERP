// Factory drafts and master records are JSON-compatible persisted data. Keep
// native structured cloning where available, and use a JSON copy on older Safari.
export function cloneData<T>(value: T): T {
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
}
