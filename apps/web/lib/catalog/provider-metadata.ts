/** Metadata must never hydrate provider shelves. Local identity wins. */
export async function resolveProviderMetadata<Local, Remote>(
  providerId: string,
  isValid: (id: string) => boolean,
  local: (id: string) => Promise<Local | null>,
  remote: (id: string) => Promise<Remote | null>,
): Promise<{ kind: "local"; value: Local } | { kind: "remote"; value: Remote } | { kind: "missing" }> {
  if (!isValid(providerId)) return { kind: "missing" };
  const existing = await local(providerId);
  if (existing !== null) return { kind: "local", value: existing };
  const fallback = await remote(providerId);
  return fallback === null ? { kind: "missing" } : { kind: "remote", value: fallback };
}
