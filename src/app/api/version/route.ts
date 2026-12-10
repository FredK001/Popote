// Commit served by this instance: the deploy workflow waits until it matches the pushed sha.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(
    { version: process.env.GIT_SHA ?? "dev" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
