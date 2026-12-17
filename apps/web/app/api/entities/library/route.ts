import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { enforceRateLimit, rateLimits } from "@/lib/rate-limit";
import { getDeezerTrack, isDeezerProviderId } from "@/lib/deezer";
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

async function resolveEntityId(
  supabase: Awaited<ReturnType<typeof supabaseServer>>,
  entity: {
    id: string | null;
    provider: "deezer";
    provider_id: string;
    type: "track";
    title: string;
    artist_name: string | null;
    cover_url: string | null;
    deezer_url: string | null;
  },
) {
  const lookup = () => supabase.from("entities").select("id")
    .eq("provider", entity.provider).eq("type", entity.type)
    .eq("provider_id", entity.provider_id).maybeSingle();
  const existing = await lookup();
  if (existing.error) throw new Error("Catalog temporarily unavailable.");
  if (existing.data) {
    if (entity.id && entity.id !== existing.data.id) throw new Error("Track identity does not match.");
    return existing.data.id;
  }
  if (entity.id) throw new Error("Track identity does not match.");

  // Only resolve unknown catalog entries. Do not overwrite existing metadata
  // with a client payload; the canonical provider supplies new metadata.
  const track = await getDeezerTrack(entity.provider_id, { throwOnError: true });
  if (!track) throw new Error("Track temporarily unavailable.");
  const inserted = await supabase.from("entities").upsert({
    provider: track.provider, provider_id: track.provider_id, type: track.type,
    title: track.title, artist_name: track.artist_name, cover_url: track.cover_url,
    deezer_url: track.deezer_url,
  }, { onConflict: "provider,type,provider_id", ignoreDuplicates: true }).select("id").maybeSingle();
  if (inserted.error) throw new Error("We could not save this track right now.");
  if (inserted.data) return inserted.data.id;
  // A concurrent insert won the uniqueness race.
  const winner = await lookup();
  if (winner.error || !winner.data) throw new Error("We could not save this track right now.");
  return winner.data.id;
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
    const entityId = await resolveEntityId(supabase, parsed.data.entity);
    const { data, error } = await supabase.rpc("set_entity_library_item", {
      p_active: parsed.data.active,
      p_entity_id: entityId,
      p_item_type: parsed.data.itemType,
      p_source: parsed.data.source,
    });

    if (error) {
      const status = error.code === "42501" ? 401 : 400;

      return NextResponse.json(
        { error: error.message, code: error.code ?? null },
        { status },
      );
    }

    const result = Array.isArray(data) ? data[0] : data;

    revalidateTag(`entity:${entityId}`, "max");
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
