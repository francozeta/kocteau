/** Validate untrusted cache-invalidation input before constructing paths/tags. */
export function parseProfileRevalidation(value: unknown) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const result: { previousUsername?: string; nextUsername?: string } = {};
  for (const field of ["previousUsername", "nextUsername"] as const) {
    const raw = input[field];
    if (raw == null) continue;
    if (typeof raw !== "string") return null;
    const username = raw.trim().toLowerCase();
    if (!username) continue;
    if (!/^[a-z0-9_]{3,20}$/.test(username)) return null;
    result[field] = username;
  }
  return result;
}
