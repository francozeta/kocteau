import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { enforceRateLimit, rateLimits } from "@/lib/rate-limit";
import { isDeezerProviderId } from "@/lib/deezer";
import { setVerifiedLibraryItem } from "@/lib/catalog/write-authority";
import { buildEntityCanonicalPath } from "@/lib/seo-routes";
import { supabaseServer } from "@/lib/supabase/server";
import { entityLibraryMutationSchema } from "@/lib/validation/schemas";
import { validationErrorResponse } from "@/lib/validation/server";

export async function GET(req: Request) {
  const providerId = new URL(req.url).searchParams.get("providerId");

  if (!providerId || !isDeezerProviderId(providerId)) {
    return NextResponse.json({ error: "Invalid track." }, { status: 400 });
  }

  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();

  if (!auth.user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("entity_library_items")
    .select("entity_id, entities!inner(provider, provider_id, type)")
    .eq("user_id", auth.user.id)
    .eq("item_type", "library")
    .eq("entities.provider", "deezer")
    .eq("entities.provider_id", providerId)
    .eq("entities.type", "track")
    .limit(1)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Could not check library." }, { status: 500 });
  }

  return NextResponse.json(
    { saved: Boolean(data) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(req: Request) {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();

  if (!auth.user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const payload = await req.json().catch(() => null);
  const parsed = entityLibraryMutationSchema.safeParse(payload);

  if (!parsed.success) {
    return validationErrorResponse(parsed.error, "Invalid library item.");
  }

  const rateLimited = await enforceRateLimit(
    rateLimits.setEntityLibraryItem,
    auth.user.id,
  );

  if (rateLimited) {
    return rateLimited;
  }

  try {
    const { data, error } = await setVerifiedLibraryItem(auth.user.id, parsed.data);
    if (error) {
      if ((error.code === "CATALOG_UNAVAILABLE" || error.code === "WRITE_UNAVAILABLE")) {
        return NextResponse.json({ error: error.message, code: error.code },
          { status: 503, headers: { "Retry-After": "5", "Cache-Control": "no-store" } });
      }
      if (error.code === "P0429") {
        return NextResponse.json({ error: "Too many requests. Please try again.", code: "RATE_LIMITED" },
          { status: 429, headers: { "Retry-After": String(Math.max(1, Number(error.details) || 60)) } });
      }
      const status = error.code === "42501" ? 401 : error.code === "P0409" ? 409 : 400;
      return NextResponse.json({ error: error.message, code: error.code ?? null }, { status });
    }

    const result = Array.isArray(data) ? data[0] : data;
    if (!result || (parsed.data.active && !result.entity_id)) {
      return NextResponse.json({ error: "Could not confirm the library change. Try again.", code: "WRITE_UNAVAILABLE" },
        { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    const entityId = result.entity_id;

    if (entityId) revalidateTag(`entity:${entityId}`, "max");
    revalidateTag(
      `entity-provider:${parsed.data.entity.provider}:${parsed.data.entity.type}:${parsed.data.entity.provider_id}`,
      "max",
    );
    revalidatePath("/library");

    if (parsed.data.entity.id) {
      revalidatePath(
        buildEntityCanonicalPath({
          id: parsed.data.entity.id,
          provider: parsed.data.entity.provider,
          provider_id: parsed.data.entity.provider_id,
          type: parsed.data.entity.type,
          title: parsed.data.entity.title,
          artist_name: parsed.data.entity.artist_name,
        }),
      );
    }

    return NextResponse.json({
      ok: true,
      entityId,
      itemType: result?.item_type ?? parsed.data.itemType,
      active: result?.active ?? parsed.data.active,
      savedAt: result?.created_at ?? null,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "We could not update your library right now.",
      },
      { status: 400 },
    );
  }
}
