# Kocteau Operations

[Docs index](./README.md) | [Local development](./setup/local-development.md) | [Supabase maintainer workflow](./maintainers/supabase-workflow.md) | [Environment and secrets](./security/environment.md) | [Discovery and curation](./discovery-curation.md) | [Release automation](./maintainers/release.md)

Load testing and launch thresholds are documented in [Load readiness](./load-readiness.md).

This file captures the production setup that lives outside the codebase.

## Function Region

Root [vercel.json](../vercel.json) places Node.js functions in `gru1`, near the
Supabase database in São Paulo (`sa-east-1`). Keeping application and database traffic in
the same region reduces network time across the multiple catalog lookups; it
does not change query execution or database capacity.

Verify the deployment's resolved `regions` and search `Server-Timing` after a
region change. Compare cold and repeated queries separately, and preserve the
existing catalog-enrichment cron. Revisit this configuration if the database
moves. CDN delivery remains managed by Vercel.

## Catalog Evidence Rollout

Apply `20260928051000_catalog_source_observations.sql` through the
[maintainer workflow](./maintainers/supabase-workflow.md) before deploying the
worker that writes source observations. The migration adds private append-only
evidence and keeps job preparation from resetting pending/failed attempts.
No evidence is reconstructed from existing metadata, and no bulk re-enrichment
is triggered. Existing exhausted jobs require an intentional retry after the
underlying provider issue is resolved.

Before rollout, run `pnpm exec supabase test db` on the local stack, regenerate
database types, and check the web build. In staging, exercise a successful lookup,
an unmatched lookup, and a provider failure through the protected worker. Verify
source identity and lookup context, retained earlier observations, and increasing
attempts/backoff. A storage error must stop the corresponding metadata projection.

The public catalog still reads its existing projected columns. Observations do
not publish tags, picks, or collections and are not exposed through a public API.
The [Studio research rollout](#studio-research-rollout) adds shared source
coordination and a worker time budget. Monitor table growth before expanding
collection volume or adding proposal retention policies.

## Supabase Auth

Kocteau is OTP-first.

Recommended settings:

- Keep email confirmation enabled.
- Use Supabase Auth for OTP generation and verification.
- Do not create a custom OTP table unless Supabase Auth becomes insufficient.
- Keep profile creation/onboarding separate from auth creation.

Current app behavior:

- `/login` and `/signup` both use `signInWithOtp`.
- New emails are allowed through `shouldCreateUser: true`.
- The app verifies codes as a normal email OTP first, then falls back to a signup confirmation OTP for newly-created users.
- After verification, users are routed through profile onboarding, taste onboarding, or `/`.

## Supabase Email Templates

Kocteau uses a code-only OTP email.

Template file:

- `apps/web/emails/supabase-otp-template.html`

Supabase dashboard location:

```text
Authentication -> Emails -> Magic Link or OTP
Authentication -> Emails -> Confirm Signup
```

Use:

```text
{{ .Token }}
```

Avoid:

```text
{{ .ConfirmationURL }}
{{ .TokenHash }}
```

Those URL variables reintroduce magic-link behavior and can confuse users because Kocteau expects the code to be entered in-app.

Existing users usually receive `Magic Link or OTP`. New emails can receive `Confirm Signup`, so both templates must use the same code-only body and a consistent subject such as `Your Kocteau code`.

## Resend SMTP

Supabase Auth sends emails through custom SMTP.

Typical Resend SMTP values:

```text
Host: smtp.resend.com
Port: 465 or 587
Username: resend
Password: Resend API key
Sender email: auth@kocteau.com
Sender name: Kocteau
```

The sender domain must be verified in Resend. Avoid using Vercel preview domains as email sender domains.

## Supabase Schema And Scripts

Fresh environments should be built from:

```text
supabase/config.toml
supabase/migrations
supabase/seeds
```

Current migration responsibilities:

- base schema, RLS, explicit grants, storage policies, and core RPCs
- recommendation v2 and historical inferred entity taste tags (new listener-to-entity inference retired)
- editorial starter picks and curator RPCs
- analytics events
- creator perks

Recommended production order for a fresh setup:

1. Review migrations against the target environment.
2. Apply migrations through the [Supabase maintainer workflow](./maintainers/supabase-workflow.md) or another approved deployment path.
3. Apply production-safe seed/configuration data only when intended.
4. Update Supabase Auth email templates.
5. Deploy the application.

Maintenance scripts live in:

```text
supabase/scripts/maintenance
```

Run destructive or optional maintenance scripts only after a backup and only when intentionally operating on that environment.

Editorial starter content is product configuration, not demo user data. Keep it out of destructive demo wipes unless you intentionally want to rebuild the curated starter catalog.

`cleanup-experimental-music-links.sql` is not part of a fresh setup. Run the maintenance copy only in environments where the old `entity_external_links`/ISRC experiment was already applied.

## Post-Deploy Checks

After deploying auth or recommendation changes:

1. Log out.
2. Request OTP on `/login` with an existing email.
3. Confirm the email contains only a 6-digit code.
4. Verify the code.
5. Request OTP on `/signup` with a new email.
6. Confirm the `Confirm Signup` email contains only a 6-digit code.
7. Verify the code.
8. Complete profile onboarding if needed.
9. Complete taste onboarding if needed.
10. Confirm `/` loads For You.
11. Like, bookmark, and open comments from For You.
12. Verify that the browser sends no behavioral analytics and the legacy event endpoint returns 204 without storing payloads.

Useful recommendation health check:

```sql
select *
from public.get_recommended_review_ids(8, null, null, null);
```

Run that recommendation check as an authenticated user context when testing from the app; direct SQL editor calls may not have `auth.uid()`.

Useful Starter Layer health check:

```sql
select *
from public.get_starter_tracks(6);
```

Useful contextual starter rail check:

```sql
select *
from public.get_starter_tracks_for_surface(
  6,
  'profile',
  'profile:kocteau',
  '{}'::text[]
);
```

Seed at least 8-12 active `starter_tracks` before inviting first users, and tag them with `starter_track_tags` so onboarding preferences can rank them.

Apply `supabase/migrations/20260601195115_starter_tracks_for_surface.sql` before deploying the contextual starter rail. The rail calls `/api/starter/rail` from the client so the main app layout does not wait on starter pick ranking for every route. The route uses the current pathname as a surface/context pair, such as `home`, `profile:kocteau`, `track:{id}`, or `studio:health`, then asks the RPC for a stable daily rotation.

Use `supabase/scripts/maintenance/starter-rail-surface-check.sql` to compare several surfaces from the SQL editor. Direct SQL editor calls may not have `auth.uid()`, so validate viewer-specific taste ranking and reviewed-track filtering from the app after logging in.

Apply `supabase/migrations/20260601211257_starter_tag_taxonomy.sql` when Starter Studio needs the expanded `era` and `format` vocabulary plus curator-only tag editing. This migration is additive: it upserts baseline eras/formats and adds `update_preference_tag()` without deleting existing tags.

Use `supabase/scripts/maintenance/starter-tag-coverage-check.sql` to find preference tags with no active starter picks. Zero coverage is not a database error; it means the vocabulary exists before the curated catalog has caught up.

Use `supabase/scripts/maintenance/starter-curation-readiness-audit.sql` before assisted starter metadata work. It is read-only and reports active starter picks missing prompts, editorial notes, `era`, `format`, or broader taste tags. Treat `genre` suggestions as human-reviewed taxonomy; prompts, editorial notes, moods, scenes, styles, eras, and formats are safer candidates for assisted drafting.

For assisted drafting, run `supabase/scripts/maintenance/starter-curation-draft-export.sql` from the SQL editor, copy the JSON cell into `tmp/starter-curation-export.json`, then run `pnpm curate:starter:draft`. The command writes `tmp/starter-curation/draft-input.json`, `draft-prompt.md`, and `draft-output-template.json`. This step still does not write to Supabase; it prepares reviewable input for a human or LLM-assisted curation pass.

After reviewing and filling `tmp/starter-curation/draft-output.json`, set `humanReviewed` to `true` and fill `reviewedBy` before running `pnpm curate:starter:sql`. The generated `tmp/starter-curation/apply-starter-curation-drafts.sql` is the SQL Editor patch. It updates prompts and editorial notes, adds existing non-genre tags, preserves manual tags, and refuses to run if any starter track id, tag slug, tag kind, or signal count is unsafe. Six non-genre signals is the ready target; twelve is the maintainer ceiling. Genre candidates are written separately to `genre-candidates-for-review.md` for human review, and `curation-review-report.md` summarizes warnings before you copy SQL into Supabase.

This workflow is maintainer-only tooling. Outputs in `tmp/` must stay out of Git, and `--allow-unreviewed` is only for local fixture tests. Do not run generated SQL against Supabase Cloud unless the draft has been human-reviewed.

For local entity tagging, use `supabase/scripts/maintenance/entity-curation-draft-export.sql`, copy the JSON cell into `tmp/entity-curation-export.json`, then run `pnpm curate:entity:draft`. Fill the generated draft manually, set `humanReviewed` to `true`, and run `pnpm curate:entity:sql` before applying the generated SQL in Supabase. This flow inserts only non-genre tags into `entity_preference_tags`, preserves existing manual tags, and keeps genre candidates in a separate review file.

The easiest way to seed starter picks is the internal route:

```text
/studio/starter
```

Private curator/admin roles authorize writes through this route; the official
badge does not grant access. It searches music, saves track metadata to the default
`starter-picks` collection, attaches editorial tags, creates lightweight new tags
when needed, and archives picks without deleting historical rows.

Starter tags affect recommendations in two stages:

1. `get_starter_tracks()` ranks starter picks against the viewer's onboarding taste.
2. The private, role-gated curator upsert can project non-default starter assertions into `entity_preference_tags`. Listener review creation/editing never writes global taste tags. Existing inferred, imported and manual rows are preserved; source defaults are quarantined rather than copied or removed. The private quarantine uses stable catalog provider/type/ID and tag slug/ID, and captures source edits and links monotonically; source removal or reimport cannot clear it. An explicit curator edit can still replace ordinary system projections.

### Signal write gate release and rollback

Apply the approved SQL before the compatible web build. The old inference RPC
remains callable but returns zero without accessing data; its old sync calls
are denied and the legacy helper handles the denial without undoing a review.
New servers make neither call. The existing curator upsert remains role-gated.
Rollback only the application if necessary; never reinstall the legacy grant,
replace either RPC with a historical implementation, or delete quarantine
records. The historical starter patch is guarded. Read-side rank and historical
tag quarantine are a separate change; preserving records is not proof of their
musical validity.

## Recommendation Health Checks

Use Cloudflare aggregate traffic, status, CPU and subrequest metrics for reliability.
Historical `supabase/scripts/maintenance/recommendation-health-checks.sql` and
`feed-tuning-baseline-snapshot.sql` remain read-only historical reports; new
behavioral events are not collected. Do not interpret zero new events as zero
listeners or as proof of recommendation quality. No raw analytics export.
For musical quality, use the offline ranking evaluation plan and blind reviews.
The former Health and Lab dashboards are retired; curator operations remain.

If the full starter migration has already landed but a legacy environment needs only the starter tag/RPC patch, review `supabase/scripts/maintenance/starter-algorithm-signals-patch.sql`. It updates only the starter tag table and related RPC functions, so it takes fewer schema locks.

Track pages currently keep Deezer as the canonical external music link. Spotify/Apple/ISRC resolution is intentionally not part of the app right now because the provider access model adds avoidable operational friction for the current product stage. Future playback should be designed as a separate YouTube embed layer, likely behind explicit curator/admin controls.

If an environment still has old ISRC/link tables from experimentation, run `supabase/scripts/maintenance/cleanup-experimental-music-links.sql` after reviewing it. Do not run new backfills or add Spotify/Apple credentials unless that integration is intentionally reopened.

Public identity and internal permissions are intentionally separate:

- `profiles.is_official`: public badge for official accounts.
- `profile_roles`: private permission rows, currently `curator` or `admin`.
- `is_starter_curator()`: checks the authenticated user's role.

The editorial starter migration grants `admin` to the profile whose username is `kocteau` when it runs. If that profile does not exist yet, create the profile first or insert the role later.

## Branching And Releases

Follow the branch and commit conventions in [AGENTS.md](../AGENTS.md). Release
Please handles versioning and changelogs; release PR merging remains manual.
See [release automation](./maintainers/release.md) and
[GitHub rules](./maintainers/github-rules.md) for the maintained procedures.

## Studio Research Rollout

Apply `20260928133212_studio_catalog_research.sql` after the source-observation
migration and before deploying Studio research. Follow the
[Supabase workflow](./maintainers/supabase-workflow.md); creating a local migration
does not apply it to cloud. Regenerate database types from the migrated schema.

Verify the SQL regressions in `supabase/tests/database` on a disposable local
stack, then run these staging checks with the cron configured:

1. Signed-out and non-curator requests to GET/POST `/api/starter/research` must
   fail before any privileged read or provider call.
2. Open a new track in Studio, request research, and inspect both sources.
   Confirm identity is unique and no starter pick, membership, or taste tag was published.
3. Reopen the same track and request it concurrently from two sessions. There
   should be one target job; requests must respect the shared MusicBrainz lease.
4. Verify missing matches, provider failure, backoff, and interrupted-worker
   recovery. Failed research must preserve source history and the editor's draft.
5. Check desktop dialog and mobile drawer, keyboard focus, source links, and
   that manual curation still works. Confirm the cron completes queued work
   after the initial post-response execution ends.

The UI shows the latest result per provider. Earlier observations remain in the
append-only table; a failed newer observation does not erase successful history.
Only the service role can execute coordination and claim RPCs. No client role
can access lease rows or observations directly.

## Studio Gateway Context Rollout

Apply `20260929024624_studio_editorial_proposals.sql` and
`20260929152706_studio_proposal_three_sources.sql` using the authorized
[migration workflow](./maintainers/supabase-workflow.md). Check remote history,
permission grants, and generated types before deploying. The runtime and budget
contract is in [Optional Gateway Context](./knowledge-layer.md#optional-gateway-context).

1. Confirm signed-out and non-curator requests to the proposal routes are denied.
2. Research a track through the current Studio flow and prepare optional context.
   Reopening or repeating with the same sources must reuse the saved result.
3. Inspect the cited signal and source links on desktop and mobile. Verify that
   source changes make earlier context stale and that manually selected signals,
   removed suggestions, notes, and the pick remain untouched.
4. Check that missing Gateway access, exhausted allowance, invalid output, and
   interrupted generation leave manual curation available. Test quota exhaustion
   on a disposable database because failures count toward the shared allowance.

For local development, use a server-only Gateway key or refresh Vercel OIDC with
the CLI after linking the existing project. Back up local overrides before
pulling environment files, which can replace them. Set
`STUDIO_PROPOSALS_ENABLED=0` to disable new inference without losing history.

For security-advisor follow-ups, use the read-only
`supabase/scripts/maintenance/advisor-hardening-00-diagnostics.sql` and current
advisor results. The old June audit is historical; schema/grant changes belong
in reviewed migrations. Smoke-test auth, avatar upload, review actions, Library,
follows, For You, and curator access after permission changes.
