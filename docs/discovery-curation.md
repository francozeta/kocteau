# Discovery And Curation

[Docs index](./README.md) | [Product](../PRODUCT.md) | [Current state](../CURRENT.md) | [Catalog research](./knowledge-layer.md)

For You routes real reviews through taste, follows, affinity, recency, quality, and
diversity. Starter picks provide curated entry points during sparse activity.
Search expands catalog candidates with a deterministic evaluator and bounded
browser-local memory. These are separate surfaces with separate baselines.

Starter taste contributions are aggregated per pick before collection membership
is considered. Belonging to several collections must not multiply a listener's
tag match; the published-collection bonus applies once, and unpublished
memberships do not affect public ranking or metadata.

The curator controls editorial publication. Catalog metadata is evidence;
accepted signals and actual listener behavior support discovery. Source collection
and proposal rules live in [Catalog research](./knowledge-layer.md).

## Implementation Map

- Feed and starter ranking: Supabase recommendation RPCs and their migrations.
- Legacy event compatibility: `/api/analytics/events` discards stale client telemetry.
- Candidate sourcing: `/api/starter/candidates` and `/api/starter/candidate-queue`.
- Editorial selection: `/studio/starter`; source inspection shares its existing editor.
- Health and rollout checks: [operations](./operations.md).

## Signal Contract

Collect no new first-party behavioral analytics. The legacy event endpoint
acknowledges stale clients without reading or storing their payload. Recommendations
consume the existing product relationships and explicit taste choices, not
impression, read-depth, or click telemetry. Discovery memory remains bounded and
browser-local. Infrastructure error and performance metrics are sufficient for
operational health.

Historical aggregate SQL reports remain available for comparison with their
original time windows; they cannot measure current engagement or validate musical
quality. Never export raw listener events. Use the offline ranking evaluation and
vetted blind listening panels instead of a dashboard.

Knowledge facts, editorial associations and listener preferences are distinct
responsibilities. A listener’s review or rating must not mutate global tags.
Historical inferred and playlist-default tags are not standalone evidence for
R1 candidate admission. Legacy For You signals remain a separate validation
question; do not adopt a new ranker before blinded human evaluation.

## Contribution Boundaries

UI accessibility, empty states, metadata mapping and candidate-scoring tests are useful focused contributions. Coordinate changes to RLS,
curator permissions, analytics schema, publication, or recommendation RPCs with
the maintainer. See the [contribution backlog](./backlog.md) for entry points and
[CURRENT.md](../CURRENT.md) for the active priority.
