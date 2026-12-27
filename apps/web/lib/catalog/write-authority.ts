import "server-only";

import { getDeezerAlbum, getDeezerTrack } from "@/lib/deezer";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { CreateReviewInput, EntityLibraryMutationInput } from "@/lib/validation/schemas";
import { verifiedAlbum, verifiedTrack, withVerifiedCatalog, type CatalogIdentity } from "./verified-metadata";

// Only verified auth.getUser() IDs may cross this server-only boundary. The
// caller never supplies actor or catalog metadata to the database directly.
async function resolveVerified(identity: CatalogIdentity) {
  return identity.type === "track"
    ? verifiedTrack(identity, await getDeezerTrack(identity.provider_id, { throwOnError: true }))
    : verifiedAlbum(identity, await getDeezerAlbum(identity.provider_id, { throwOnError: true }));
}

export function publishCatalogReview(actor: string, review: CreateReviewInput) {
  const identity = { provider: review.provider, provider_id: review.provider_id, type: review.type };
  return withVerifiedCatalog(
    (catalog) => supabaseAdmin().rpc("publish_catalog_review", {
      p_actor: actor,
      p_provider: identity.provider,
      p_provider_id: identity.provider_id,
      p_type: identity.type,
      p_rating: review.rating,
      p_review_title: review.review_title ?? undefined,
      p_review_body: review.review_body ?? undefined,
      p_is_pinned: review.is_pinned,
      p_catalog: catalog,
    }),
    () => resolveVerified(identity),
  );
}

export function setVerifiedLibraryItem(actor: string, input: EntityLibraryMutationInput) {
  // PostgreSQL RETURNS TABLE does not expose row nullability to the type generator.
  // Removing a missing item intentionally returns null identity and timestamp.
  return withVerifiedCatalog<{
    active: boolean;
    created_at: string | null;
    entity_id: string | null;
    item_type: string;
  }[]>(
    (catalog) => supabaseAdmin().rpc("set_verified_library_item", {
      p_actor: actor,
      p_provider_id: input.entity.provider_id,
      p_active: input.active,
      p_source: input.source,
      p_expected_id: input.entity.id ?? undefined,
      p_catalog: catalog,
    }),
    () => input.active ? resolveVerified(input.entity) : Promise.resolve(null),
  );
}
