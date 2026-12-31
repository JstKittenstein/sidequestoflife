/** Supabase query errors are plain objects, not Error instances. */
export function errorMessage(e: unknown, fallback: string): string {
  if (typeof e === "object" && e !== null && "message" in e && typeof e.message === "string") return e.message;
  return fallback;
}
