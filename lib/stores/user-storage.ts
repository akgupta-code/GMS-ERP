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
  return `granite:user:${encodeURIComponent(userId)}:`;
}

export function getUserStorageKey(key: string, userId = getActiveStorageUser()): string {
  return `${getUserStoragePrefix(userId)}${key}`;
}
