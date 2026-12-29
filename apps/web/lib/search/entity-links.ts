type EntityCandidate = { provider_id: string; entity_id?: string | null };

export async function attachEntityIds<T extends EntityCandidate>(
  candidates: readonly T[],
  lookup: (providerIds: string[]) => Promise<ReadonlyMap<string, string>>,
): Promise<(T & { entity_id: string | null })[]> {
  // Provider IDs here are for one provider and one entity kind (tracks).
  // Conflicting explicit canonical links are evidence, not permission to guess.
  const known = new Map<string, string>();
  const ambiguous = new Set<string>();
  const unresolvedIds = new Set<string>();
  for (const { provider_id, entity_id } of candidates) {
    if (entity_id == null) {
      unresolvedIds.add(provider_id);
      continue;
    }
    const previous = known.get(provider_id);
    if (previous !== undefined && previous !== entity_id) ambiguous.add(provider_id);
    known.set(provider_id, entity_id);
  }
  const unresolved = [...unresolvedIds].filter(id => !known.has(id)).sort();
  let entityIds = known;

  if (unresolved.length) {
    try {
      entityIds = new Map([...await lookup(unresolved), ...known]);
    } catch {
      console.warn("[search.entity_links] lookup unavailable");
      // Preserve available identities when the shared lookup fails.
    }
  }

  return candidates.map((candidate) => ({
    ...candidate,
    entity_id: candidate.entity_id ?? (ambiguous.has(candidate.provider_id) ? null : entityIds.get(candidate.provider_id) ?? null),
  }));
}
