# Supabase Maintainer Workflow

[Docs index](../README.md) | [Operations](../operations.md) | [Local development](../setup/local-development.md) | [Environment and secrets](../security/environment.md)

Kocteau uses two Supabase workflows:

- Contributors use the Docker-backed local stack.
- Maintainers use versioned migrations against Supabase Cloud projects.

This keeps public contribution safe while letting maintainers operate like a SaaS project with staging, production, and migration history.

## CLI Installation

The Supabase CLI is installed as a repo dev dependency:

```bash
pnpm exec supabase --version
pnpm supabase:version
```

Do not rely on a global `supabase` binary. Use `pnpm` scripts so everyone runs the version pinned by the repo lockfile.

## CLI Credential Compatibility

CLI 2.109.1 contains both newer management commands and legacy database commands.
On Linux, a browser login stored in the keyring can work for project/history
reads while a legacy database command reports a missing token. A successful
project listing alone does not verify migration credentials.

For that case, provide the authenticated credential through the supported
SUPABASE_ACCESS_TOKEN environment variable using a private secret store.
Keep its value out of command arguments, repository files and diagnostics.
Re-run the pinned dry run before applying any migration; missing credentials
still mean delivery is pending.

## Environment Model

Use separate Supabase Cloud projects:

- Development cloud: maintainer-only experiments that need real cloud behavior.
- Staging: production-shaped verification before launch.
- Production: real users and canonical data.

Contributors should not connect to any cloud project by default. Their workflow remains local:

```bash
pnpm supabase:start
pnpm supabase:reset
pnpm supabase:types
pnpm dev:web
```

## Maintainer Commands

Use these for cloud work:

```bash
pnpm supabase:login
pnpm supabase:link --project-ref <project-ref>
pnpm supabase:migration:list:linked
pnpm supabase:db:push:dry
pnpm supabase:db:lint:linked
pnpm supabase:db:advisors:linked
pnpm supabase:db:push
pnpm supabase:types:linked
```

Use these for migration authoring:

```bash
pnpm supabase:migration:new descriptive_name
pnpm supabase:reset
pnpm supabase:lint
pnpm supabase:types
```

Use these for local contributor-compatible checks:

```bash
pnpm supabase:start
pnpm supabase:status
pnpm supabase:reset
pnpm supabase:lint
pnpm supabase:types
```

## Migration Rules

- Migration delivery includes CLI execution and verification. A checked-in SQL
  file is not evidence that a database was migrated.
- Cloud writes require the maintainer's authorization for this repository and
  target environment. When that authorization already covers the current work,
  execute the workflow without requesting it again. Contributors and other
  repositories establish their own authorization; do not inherit another user's
  consent. Resets, migration-history repairs, and destructive maintenance are
  separate operations.
- Before applying, confirm the linked target and inspect every pending migration.
  After applying, check linked history, exercise the affected permissions/flow,
  regenerate types, and record the result in CURRENT.md. Report any unavailable
  credential, execution failure, or unverified flow explicitly as pending.
- Every schema change must be in `supabase/migrations`.
- Every exposed table needs RLS and explicit grants.
- Sensitive writes should go through server routes or curator-only RPCs.
- Run `pnpm supabase:db:push:dry` before any cloud push.
- Do not use `supabase db reset` against cloud databases.
- Do not run `supabase/scripts/maintenance` unless the script is reviewed for that target environment.
- Regenerate types after migrations are applied to the environment being verified.

### Catalog authority gate (candidate)

Do not apply the two pending catalog authority migrations blindly as a batch to
a running deployment. Verify the additive RPCs and the fixed rolling-window
schema first on an isolated database, then verify a compatible server build with
a server-only Supabase secret. After the compatible build is serving writes,
apply the restrictive gate in a controlled cutover; reconcile the actual
migration list and use an approved staged release plan. If old/new deployments
cannot be separated reliably, pause writes during cutover while retaining public
reads. Do not restore the retired open catalog permissions as rollback.
Before merging a staged release, inspect the production Supabase GitHub
integration and its deployment workflows. A main-branch merge may apply all
pending SQL immediately, independently of Cloudflare's build. Establish and
verify the intended migration trigger sequence before the merge; if it cannot
be coordinated, stop rather than rely on a manual CLI dry-run alone. Confirm
production Worker configuration against existing deployed bindings before the
cutover; keep existing KV and runtime secrets, never force an unexplained
configuration override.

The legacy table/RPC maintenance scripts deliberately refuse to run after the
new authority functions exist. A legacy rate-limit primary key with duplicate
scope/identifier pairs stops the migration; resolve that transient history
explicitly rather than silently deleting rows.

### Isolated catalog CI

The catalog integration workflow runs the pinned Supabase CLI on a disposable
GitHub runner with the repository migrations and seed fixtures. It verifies
database tests, official RPC signatures, captured OTP via Mailpit, browser
Review/Library concurrency and Studio access using actual local
Auth/PostgREST/Postgres. The Deezer transport is a loopback fixture. No hosted
project, linked CLI command, external email or production credential is used.
The matrix pairs Next/Chromium and the built Vinext Worker/WebKit. The latter
uses the existing Vite plugin's Miniflare/workerd runtime and disposable local
KV/assets/rate-limit bindings; all outbound service calls are restricted to the
local Supabase and synthetic provider. It is not a multi-region Cloudflare test.

For the Vinext staged rehearsal, after the fully migrated database checks and
type generation, reset **only the disposable runner** to the historical schema,
seed synthetic history, and apply the exact expansion SQL with
`supabase/scripts/rehearse-catalog-cutover.sh`. The compatible build publishes
one review before applying the restrictive gate in the same running process;
the rest of the journeys run post-gate. The last phase rehearses fail-closed
write suspension in a local SQL transaction (not an actual Worker version
rollback) and verifies legacy permissions remain denied. The rehearsal does not
modify migration history manually or target an externally supplied database.

The hosted visual preview remains Access protected but shares the production
Supabase URL. Do not log in or perform any authenticated action or write there.
Use the disposable CI for OTP (Mailpit), review and social interactions,
identity isolation, draft recovery and relationship repair. No active
WebAuthn implementation exists in tracked application code; historical
references and commented Auth config are not a passkey flow. Do not add
another Auth system for K1. Physical Safari and real distributed cache
invalidation are not established by local WebKit/workerd.

## Development Workflow

For normal product work:

1. Create or edit migration SQL in `supabase/migrations`.
2. Test locally with Docker:

```bash
pnpm supabase:reset
pnpm supabase:lint
pnpm supabase:types
pnpm --filter web lint
pnpm --filter web build
```

3. Open a PR with the migration and generated types.

## Staging Workflow

After a PR is ready:

1. Link the staging project:

```bash
pnpm supabase:link --project-ref <staging-ref>
```

2. Check migration history:

```bash
pnpm supabase:migration:list:linked
```

3. Preview pending migrations:

```bash
pnpm supabase:db:push:dry
```

4. Apply migrations only after reviewing the dry run:

```bash
pnpm supabase:db:push
pnpm supabase:db:lint:linked
pnpm supabase:db:advisors:linked
pnpm supabase:types:linked
```

5. Deploy the staging web app and manually verify the affected flows.

## Production Workflow

Production follows the same shape as staging, with more ceremony:

1. Confirm staging has passed.
2. Confirm the migration list is in sync.
3. Take or confirm an available backup for risky schema work.
4. Run:

```bash
pnpm supabase:db:push:dry
```

5. Review pending migration names and SQL.
6. Apply:

```bash
pnpm supabase:db:push
pnpm supabase:db:lint:linked
pnpm supabase:db:advisors:linked
```

7. Deploy web.
8. Run post-deploy checks from [operations](../operations.md).

## Branch And Project Hygiene

- Keep `.temp` and any local Supabase state out of git.
- Do not commit access tokens, database URLs, passwords, service role keys, or cloud anon keys.
- If a cloud project and local migrations diverge, stop and inspect with `pnpm supabase:migration:list:linked` before using repair commands.
- Repair commands require maintainer review because they change migration history.

## Docker Boundary

Docker remains required for contributor local Supabase and local migration resets.

Maintainers do not need Docker for daily cloud operations such as:

```bash
pnpm supabase:migration:list:linked
pnpm supabase:db:push:dry
pnpm supabase:db:push
pnpm supabase:types:linked
```

Use Docker when you want local parity before a PR. Use Cloud when you are deploying versioned migrations to staging or production.
