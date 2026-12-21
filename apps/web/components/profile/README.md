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
Keep the screen-reader loading announcement and check Feed → Profile → Back.
The profile blur ends at the mobile content inset so the username starts sharp.

Metadata and the page share one anonymous PostgREST request per cold username.
Left embeds keep profiles without a badge or reviews visible. Only the unlock
date is selected for the public badge. The shared result uses a 60 second TTL
and the profiles, reviews and username tags. A read failure must throw before
caching. Only a missing row calls `notFound()`. Open Graph image routes keep
the smaller identity lookup.

Load private likes, bookmarks and follow state outside the public cache.
Skip follow checks for guests and owners. Render pinned first, once.
Check owner, visitor, guest, empty profile, transient failure and missing user.
See the profile cases in `lib/queries/feed-cache.test.ts`.
