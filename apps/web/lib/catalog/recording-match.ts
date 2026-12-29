export type RecordingIdentity = {
  title: string;
  artistName: string | null;
  isrc?: string | null;
  durationSeconds?: number | null;
  // undefined: source omitted credits; null: supplied but ambiguous/incomplete.
  creditNames?: string[] | null;
};

export type RecordingCandidate = {
  id: string;
  title: string;
  score?: number;
  length?: number;
  disambiguation?: string;
  isrcs?: string[];
  "artist-credit"?: Array<{ name?: string; joinphrase?: string; artist?: { name?: string } }>;
};

export function normalizeCatalogText(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function normalizeIsrc(value: string | null | undefined) {
  const normalized = value?.replace(/[\s-]/g, "").toUpperCase();
  return normalized && /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(normalized) ? normalized : null;
}

export function isKnownRecordingDuration(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function recordingDurationsAgree(left: unknown, right: unknown) {
  return isKnownRecordingDuration(left) && isKnownRecordingDuration(right) &&
    Math.abs(left - right) <= 5;
}

export function recordingArtistCredit(candidate: RecordingCandidate) {
  return (candidate["artist-credit"] ?? [])
    .map((part) => `${part.name ?? part.artist?.name ?? ""}${part.joinphrase ?? ""}`).join("");
}

// Source credit tuples are persisted as three aligned bounded arrays. Only
// an intact, ordered set of Main credits can corroborate a combined credit.
export function providerMainCreditNames(
  primaryName: string | null, primaryId: unknown,
  status: unknown, ids: unknown, names: unknown, roles: unknown,
): string[] | null | undefined {
  if (status === undefined && ids === undefined && names === undefined && roles === undefined) return undefined;
  if (status !== "provided" || !Array.isArray(ids) || !Array.isArray(names) || !Array.isArray(roles) ||
      !ids.length || ids.length > 16 || ids.length !== names.length || ids.length !== roles.length ||
      !ids.every(id => typeof id === "string" && /^[1-9]\d{0,19}$/.test(id)) ||
      !names.every(name => typeof name === "string" && name.length <= 200 && normalizeCatalogText(name)) ||
      !roles.every(role => role === "Main") || ids[0] !== primaryId ||
      normalizeCatalogText(names[0]) !== normalizeCatalogText(primaryName ?? "") ||
      new Set(ids).size !== ids.length || new Set(names.map(normalizeCatalogText)).size !== names.length) return null;
  return names;
}

export function sameCreditNames(left: unknown, right: unknown) {
  return Array.isArray(left) && Array.isArray(right) && left.length > 0 && left.length === right.length &&
    left.every((name, i) => typeof name === "string" && typeof right[i] === "string" &&
      !!normalizeCatalogText(name) && normalizeCatalogText(name) === normalizeCatalogText(right[i]));
}

export function recordingCreditNames(candidate: RecordingCandidate): string[] {
  const parts = candidate["artist-credit"] ?? [];
  // Featured/otherwise ambiguous joins are not corroborated by a Main-only list.
  if (parts.some((part, i) => i === parts.length - 1
    ? !!part.joinphrase?.trim()
    : !["&", "and", ",", "+"].includes((part.joinphrase ?? "").trim().toLowerCase()))) return [];
  return parts.map(part => part.name ?? part.artist?.name ?? "");
}

export function selectRecordingMatch<T extends RecordingCandidate>(
  candidates: T[] | undefined, identity: RecordingIdentity,
): T | null {
  const title = normalizeCatalogText(identity.title);
  const artist = normalizeCatalogText(identity.artistName ?? "");
  const isrc = normalizeIsrc(identity.isrc);
  if (!title || !artist || !isrc || identity.creditNames === null || !isKnownRecordingDuration(identity.durationSeconds)) return null;

  if (identity.creditNames !== undefined && (!identity.creditNames?.length ||
      normalizeCatalogText(identity.creditNames[0]) !== artist ||
      new Set(identity.creditNames.map(normalizeCatalogText)).size !== identity.creditNames.length)) return null;

  const matches = (candidates ?? []).filter((candidate) => {
    if (!Number.isFinite(candidate.score) || (candidate.score ?? 0) < 85 || normalizeCatalogText(candidate.title) !== title) return false;
    if (identity.creditNames?.length) {
      if (!sameCreditNames(identity.creditNames, recordingCreditNames(candidate))) return false;
    } else if (normalizeCatalogText(recordingArtistCredit(candidate)) !== artist) return false;
    if (!candidate.isrcs?.some((value) => normalizeIsrc(value) === isrc)) return false;
    if (!isKnownRecordingDuration(candidate.length) ||
        !recordingDurationsAgree(candidate.length / 1_000, identity.durationSeconds)) return false;

    // A high search score is not evidence that a live/edit/remix is the selected recording.
    const context = normalizeCatalogText(candidate.disambiguation ?? "");
    for (const version of ["live", "remix", "demo", "instrumental", "karaoke", "edit", "acoustic"]) {
      if (new RegExp(`\\b${version}\\b`).test(context) && !new RegExp(`\\b${version}\\b`).test(title)) return false;
    }
    return true;
  });

  // Do not choose an arbitrary row when the sources still disagree on identity.
  return matches.length === 1 ? matches[0] : null;
}
