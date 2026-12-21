# Profile

## Entry Points

- Public profile composition: `profile-page-header.tsx`, [profile route](../../app/%28main%29/u/%5Busername%5D/page.tsx).
- Editing: `profile-editor-form.tsx`; avatar upload/crop components stay together.
- Curator applications: `curator-application-client.tsx`.
- Follow action: `follow-profile-button.tsx`, `hooks/use-profile-follow.ts`.
- Reads/writes: `lib/queries/profiles.ts`, `app/api/profile`, `app/api/profiles/[profileId]/follow`.

## Preserve

Public profiles support taste discovery. Account actions require the appropriate
session. Official badges do not grant curator access. Storage permissions and
server/client boundaries follow [architecture](../../../../docs/core-architecture.md).

## Check

Run tests, lint, and the web build. Check owner/other-listener/signed-out states,
nullable onboarding usernames, follow rollback, avatar crop/upload, curator
applications, and mobile layout.

## Profile navigation

The shared reading layout retains the previous list until the profile is ready.
Keep the profile link pending indicator and test Feed → Profile → Back. Direct
entry uses the main loading boundary. On a missing profile the route calls
`notFound()`. A failed read must remain retryable.

Metadata and page rendering share the public identity and public review bundle
within a React request. The existing tagged public caches remain in place.
Start creator perks and follow checks after identity resolution, independently
of the review list. Skip follow checks for guests and owners. Only the current
viewer receives likes and bookmarks. Render one server list with the pinned review first. The public bundle
already excludes its ID from subsequent rows. Preserve the inline pin label,
owner permissions and direct music links without a duplicate activity carousel.

For a cold fixture, hold review reads and verify perks can start before release.
Expect one identity and one review read across metadata and page rendering.
Test owner, another listener, anonymous access and a missing username separately.
