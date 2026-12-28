# Studio

## Entry Points

- Editor: `starter-studio-client.tsx`; research: `starter-catalog-research.tsx`.
- Optional context: `starter-editorial-proposal.tsx` and its adjacent CSS module.
- APIs: `app/api/starter/research`, `app/api/starter/proposals`.
- Domain: `lib/catalog/research.ts`, `lib/catalog/signal-proposals.ts`, `lib/curation`.
- Offline comparison: `lib/discovery/{lab-snapshot,mmr}.ts` and the existing ranking runner.

## Preserve

Private curator/admin roles authorize every privileged action. Research and
proposals leave saved/manual choices intact; publication uses the normal save
boundary. Queue, evidence, and budget rules live in
[catalog research](../../../../docs/knowledge-layer.md).

Saving or archiving a Starter track immediately expires the shared
`starter-tracks` data tag used by public picks and local Search. Both `/home`
and the authenticated root are revalidated; failed mutations leave the valid
catalog cache intact.

The Health and Discovery Lab dashboards are retired. Keep Starter and Curator
operations private; the ranking fixture and snapshot runner use local files only.

## Check

Run tests, lint, and the web build. Follow [Studio rollout checks](../../../../docs/operations.md#studio-research-rollout)
for permissions, retries, stale context, preserved manual edits, cron recovery,
and the desktop dialog/mobile drawer. Consult CURRENT.md before schema work.

For local ranking evaluation, use [the ranking evaluation plan](../../../../.plan/discovery-ranking-evaluation.md).
Verify retired routes do not render dashboards, plus the existing curator role
and the offline snapshot tests. No new behavioral event pipeline.
