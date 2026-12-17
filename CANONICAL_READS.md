# Canonical review read consolidation

Candidate starts at `0eb6c96` (Core Integrity). No visual component, layout, CSS, URL format, schema, or production deployment change.

Live read-only verification: public.reviews.short_id is GENERATED ALWAYS as left(replace(id::text,'-',''),12); reviews_short_id_key is unique; zero mismatches among existing rows. Full UUID and 12-character canonical slug now use the same indexed query and data-cache key, with exact UUID verification on full-ID requests. Eight-character historical aliases remain separately resolved with limit(2) and ambiguous matches rejected. Both canonical metadata and rendering use the normalized React-cached loader. Missing rows remain cacheable under the existing TTL; transport failures throw instead of creating false absence. No global negative-cache attack immunity is claimed.

Cache tags: separate shared list invalidation from canonical projections. Actual profile edits and review creation (which may update catalog metadata) still invalidate shared review metadata. Review edits/deletes and likes retain targeted expiry, successful comment mutations now expire the affected review. Catalog/author changes outside those routes remain subject to the existing 60-second TTL. No claim of strict distributed cache consistency or immediate revocation across KV locations. Viewer state is outside public cache.

Bundle returns 503 on public origin failure rather than a false 404; public bundle and comment reads skip auth network lookup when no session cookie. Existing UI untouched.

Validation plan: unit identity tests, existing canonical HTTP fixture (cold/warm reads, full UUID suffix mismatch, list vs metadata invalidation, edit/delete/create, ambiguous alias and transport failures), docs, lint, types, one production-mode Cloudflare preview build. Production Supabase remains read-only for this iteration. Previous database hardening remains separate/unapplied. 
