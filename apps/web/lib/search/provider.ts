import type { SearchScope } from "../search-types";
import type { KocteauTrackSearchCandidate } from "./kocteau-first";

/** Keep provider-specific network calls and payload mapping outside the search engine.
 * The deployed wire format is still Deezer-compatible; another adapter requires
 * explicit identity/URL compatibility work before it is enabled.
 */
export type CatalogProviderCandidate<P extends string = "deezer"> =
  Omit<KocteauTrackSearchCandidate, "provider"> & { provider: P };
export interface CatalogSearchProvider<P extends string = "deezer"> {
  readonly id: P;
  search(query: string, scope: SearchScope, signal: AbortSignal): Promise<{
    candidates: CatalogProviderCandidate<P>[];
    errors: unknown[];
  }>;
  describeError(error: unknown): Record<string, unknown>;
}
