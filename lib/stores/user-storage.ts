const USER_STORAGE_ROOT = "granite:user:";

let activeUserId: string | null = null;

export function setActiveStorageUser(userId: string): boolean {
  if (activeUserId === userId) return false;
  activeUserId = userId;
  return true;
}

function getActiveStorageUser(): string {
  if (!activeUserId) throw new Error("User-scoped storage is not initialized.");
  return activeUserId;
}

function getUserStoragePrefix(userId = getActiveStorageUser()): string {
  return `${USER_STORAGE_ROOT}${encodeURIComponent(userId)}:`;
}

export function getUserStorageKey(key: string, userId = getActiveStorageUser()): string {
  return `${getUserStoragePrefix(userId)}${key}`;
}

/** Whether a stored key holds `key` for any user, so a sign-out can sweep one feature's items. */
export function isUserStorageKey(storageKey: string, key: string): boolean {
  return storageKey.startsWith(USER_STORAGE_ROOT) && storageKey.endsWith(`:${key}`);
}
