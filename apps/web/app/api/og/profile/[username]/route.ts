import { createProfileOgImage } from "@/lib/og";
import { getPublicProfileByUsername } from "@/lib/queries/profiles";

export const runtime = "nodejs";
export const revalidate = 300;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ username: string }> },
) {
  const { username } = await params;
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  let profile;
  try {
    profile = await getPublicProfileByUsername(username);
  } catch {
    return new Response("Temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  if (!profile) {
    return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  return createProfileOgImage({
    username: profile.username,
    displayName: profile.display_name,
    avatarUrl: profile.avatar_url,
    bio: profile.bio,
  });
}
