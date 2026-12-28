export const dynamic = "force-dynamic";

// Older editors can safely finish a draft without starting context generation.
export function GET() {
  return Response.json({ proposal: null, available: false, stale: false, needsResearch: false }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export function POST() {
  return Response.json({ error: "Context generation has been retired." }, {
    status: 410, headers: { "Cache-Control": "private, no-store" },
  });
}
