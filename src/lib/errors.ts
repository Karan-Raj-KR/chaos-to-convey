/** Returns a log-safe error identifier (never the message, which may contain user data). */
export function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "UnknownError";
}
