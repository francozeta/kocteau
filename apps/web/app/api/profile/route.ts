import { REVIEW_PUBLIC_METADATA_TAG } from "@/lib/publication/canonical-identity";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { enforceRateLimit, rateLimits } from "@/lib/rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

import { parseProfileRevalidation } from "@/lib/profile-revalidation";

export async function POST(req: Request) {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();

  if (!auth.user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const rateLimited = await enforceRateLimit(
    rateLimits.revalidateProfile,
    auth.user.id,
  );

  if (rateLimited) {
    return rateLimited;
  }

  const payload = parseProfileRevalidation(await req.json().catch(() => null));
  if (!payload) {
    return NextResponse.json({ error: "Invalid profile revalidation request." }, { status: 400 });
  }

  const { data: currentProfile, error: profileError } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", auth.user.id)
    .maybeSingle<{ username: string | null }>();

  if (profileError) {
    return NextResponse.json({ error: "Profile temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  const usernames = new Set(
    [payload.previousUsername, payload.nextUsername, currentProfile?.username?.trim().toLowerCase()]
      .filter((value): value is string => Boolean(value)),
  );

  revalidateTag("profiles", "max");
  revalidateTag("reviews", "max");
  // Author or catalog metadata is embedded in the public review projection.
  revalidateTag(REVIEW_PUBLIC_METADATA_TAG, "max");
  revalidateTag("feed", "max");
  revalidatePath("/");
  revalidatePath("/library");
  revalidatePath("/saved");
  revalidatePath("/notifications");
  revalidatePath("/onboarding");

  for (const username of usernames) {
    revalidateTag(`profile:${username}`, "max");
    revalidatePath(`/u/${username}`);
  }

  return NextResponse.json({ ok: true });
}
