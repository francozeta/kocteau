/**
 * Offline route projection prototype. The caller must supply a complete,
 * visibility-filtered set of published canonical paths, not raw database rows.
 * This module has no I/O and does not authorize access to any content.
 */
const compact = /^\/(tracks|albums|artists|reviews)\/([a-z0-9]+(?:-[a-z0-9]+)*)-([0-9a-f]{12})$/;
const profile = /^\/u\/[a-z0-9_]{3,20}$/;

/**
 * @param {readonly string[]} paths
 * @param {{version: string, expiresAt: number}} publication
 */
export function createPublicRouteIndex(paths, publication) {
  if (!publication.version || !Number.isFinite(publication.expiresAt)) {
    throw new Error("Invalid publication metadata");
  }
  /** @type {Map<string, string>} */
  const byIdentity = new Map();
  /** @type {Set<string>} */
  const exact = new Set();
  for (const path of paths) {
    // The publisher must deduplicate repeated references by full identity first.
    // A path-only index cannot distinguish two full UUIDs with identical slugs.
    if (exact.has(path)) throw new Error("Duplicate public path");
    const match = compact.exec(path);
    if (!match && !profile.test(path)) throw new Error("Noncanonical public path");
    if (match) {
      const key = match[1] + ":" + match[3];
      const existing = byIdentity.get(key);
      if (existing && existing !== path) throw new Error("Ambiguous public identity");
      byIdentity.set(key, path);
    }
    exact.add(path);
  }
  const version = publication.version;
  const expiresAt = publication.expiresAt;
  return {
    version,
    size: exact.size,
    /**
     * Use only for anonymous canonical document reads. A miss is not
     * permission to fetch the origin; a stale index is not proof of absence.
     * @param {string} pathname
     * @param {number} now
     * @returns {{kind: "found" | "redirect", path: string} | {kind: "missing" | "unavailable" | "unsupported"}}
     */
    resolve(pathname, now) {
      const match = compact.exec(pathname);
      if (!match && !profile.test(pathname)) return { kind: "unsupported" };
      if (!Number.isFinite(now) || now >= expiresAt) return { kind: "unavailable" };
      if (exact.has(pathname)) return { kind: "found", path: pathname };
      const canonical = match && byIdentity.get(match[1] + ":" + match[3]);
      if (canonical) return { kind: "redirect", path: canonical };
      return { kind: "missing" };
    },
  };
}
