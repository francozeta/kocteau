export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ error: "Context generation has been retired." }, {
    status: 410, headers: { "Cache-Control": "private, no-store" },
  });
}
