// Old tabs can still send queued telemetry. Never parse, authenticate, or store it.
export function POST() {
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "private, no-store" },
  });
}
