import "server-only";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { type AvatarLogContext, signProfileAvatars } from "@/lib/profiles/storage";
import type { createServerSupabaseClient } from "@/lib/supabase/server";

type ServerSupabaseClient = Awaited<ReturnType<typeof createServerSupabaseClient>>;

/** One row of `daybook_entry_author_avatars`: an entry and its author's picture path. */
interface EntryAvatarRow {
  avatar_path: string;
  entry_id: string;
}

/**
 * Signed picture links for the authors of the given entries, keyed by entry id. Entries whose author
 * has no picture, or whose picture cannot be read or signed, are left out, so their rows show
 * initials. One database read and at most one storage call serve a whole page.
 */
export async function entryAuthorAvatarUrls(
  supabase: ServerSupabaseClient,
  entryIds: readonly string[],
  context: AvatarLogContext
): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  if (entryIds.length === 0) return urls;

  const { data, error } = await supabase.rpc("daybook_entry_author_avatars", {
    p_entry_ids: [...new Set(entryIds)],
  });
  if (error) {
    logDatabaseError({
      context: { phase: "author pictures" },
      error,
      method: context.method,
      route: context.route,
      userId: context.userId,
    });
    return urls;
  }

  const pathByEntry = new Map<string, string>();
  for (const row of (data ?? []) as EntryAvatarRow[]) {
    pathByEntry.set(row.entry_id, row.avatar_path);
  }
  const signed = await signProfileAvatars([...pathByEntry.values()], context);
  for (const [entryId, path] of pathByEntry) {
    const url = signed.get(path);
    if (url !== undefined) urls.set(entryId, url);
  }
  return urls;
}
