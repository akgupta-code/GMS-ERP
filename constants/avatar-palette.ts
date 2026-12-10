/**
 * Avatar fallback colours, one picked per name. Each entry is a full class string so Tailwind keeps it.
 * The 600–700 shades keep white text above 4.5:1 in both themes. No red or green, which read as error or success.
 */
export const AVATAR_PALETTE = [
  "bg-blue-600 text-white",
  "bg-indigo-600 text-white",
  "bg-violet-600 text-white",
  "bg-fuchsia-700 text-white",
  "bg-pink-700 text-white",
  "bg-cyan-700 text-white",
  "bg-teal-700 text-white",
  "bg-slate-600 text-white",
] as const;
