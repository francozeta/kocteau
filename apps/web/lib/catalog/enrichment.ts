import "server-only";

import {
  getDeezerAlbum,
  getDeezerTrack,
  type DeezerAlbumResult,
  type DeezerTrackResult,
} from "@/lib/deezer";
import {
  findMusicBrainzArtist,
  findMusicBrainzRecording,
  findMusicBrainzReleaseGroup,
} from "@/lib/catalog/musicbrainz";
import {
  collectCatalogSource,
  priorRecordingProjection,
  catalogResearchVersion,
  type CatalogLookup,
  type CatalogSourceObservation,
} from "@/lib/catalog/source-evidence";
import {
  normalizeDeezerAlbum,
  normalizeDeezerTrack,
  normalizeMusicBrainzArtist,
  normalizeMusicBrainzEntity,
} from "@/lib/catalog/source-normalization";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { CatalogResearchDeferred, withMusicBrainzLease } from "./source-lease";
import { isKnownRecordingDuration, normalizeIsrc, providerMainCreditNames } from "./recording-match";

type ArtistRow = Database["public"]["Tables"]["artists"]["Row"];
type EntityRow = Database["public"]["Tables"]["entities"]["Row"];
type CatalogJob =
  Database["public"]["Functions"]["claim_catalog_enrichment_job"]["Returns"][number];

async function persistSourceObservation(job: CatalogJob, observation: CatalogSourceObservation) {
  const { error } = await supabaseAdmin()
    .from("catalog_source_observations")
    .insert({
      job_id: job.job_id,
      source: observation.source,
      source_entity_type: observation.sourceEntityType,
      source_entity_id: observation.sourceEntityId,
      status: observation.status,
      lookup: observation.lookup,
      facts: observation.facts,
      match_score: observation.matchScore,
      error_code: observation.errorCode,
      schema_version: observation.schemaVersion,
      retrieved_at: observation.retrievedAt,
    });

  if (error) {
    throw error;
  }
}

function entityLookup(entity: EntityRow, preserveRecording = false): CatalogLookup {
  return {
    provider: entity.provider,
    providerId: entity.provider_id,
    type: entity.type,
    title: entity.title,
    artistName: entity.artist_name,
    researchVersion: catalogResearchVersion,
    ...(preserveRecording && entity.type === "track"
      ? { priorProjection: priorRecordingProjection(entity) } : {}),
  };
}

async function enqueueRelatedTargets(targets: Array<{
  target_type: "artist" | "entity";
  target_id: string;
}>) {
  if (targets.length === 0) {
    return;
  }

  const supabase = supabaseAdmin();
  const { error } = await supabase
    .from("catalog_enrichment_jobs")
    .upsert(targets, {
      onConflict: "target_type,target_id",
      ignoreDuplicates: true,
    });

  if (error) {
    throw error;
  }
}

async function upsertArtistFromDeezer({
  providerId,
  name,
  imageUrl,
}: {
  providerId: string | null;
  name: string | null;
  imageUrl: string | null;
}) {
  if (!providerId || !name) {
    return null;
  }

  const supabase = supabaseAdmin();
  const { data, error } = await supabase
    .from("artists")
    .upsert(
      {
        provider: "deezer",
        provider_id: providerId,
        name,
        image_url: imageUrl,
        deezer_url: `https://www.deezer.com/artist/${providerId}`,
      },
      { onConflict: "provider,provider_id" },
    )
    .select("id")
    .single();

  if (error) {
    throw error;
  }

  return data.id;
}

async function upsertAlbumFromDeezer({
  album,
  artistId,
}: {
  album: Pick<
    DeezerAlbumResult,
    "id" | "title" | "artist_name" | "cover_url" | "deezer_url" | "release_date" | "record_type"
  >;
  artistId: string | null;
}) {
  const supabase = supabaseAdmin();
  const { data, error } = await supabase
    .from("entities")
    .upsert(
      {
        provider: "deezer",
        provider_id: album.id,
        type: "album",
        title: album.title,
        artist_name: album.artist_name,
        artist_id: artistId,
        cover_url: album.cover_url,
        deezer_url:
          album.deezer_url ?? `https://www.deezer.com/album/${album.id}`,
        release_date: album.release_date,
        record_type: album.record_type,
      },
      { onConflict: "provider,type,provider_id" },
    )
    .select("id")
    .single();

  if (error) {
    throw error;
  }

  return data.id;
}

async function hydrateTrackContext(entity: EntityRow, track: DeezerTrackResult) {
  const supabase = supabaseAdmin();
  const artistId = await upsertArtistFromDeezer({
    providerId: track.artist_id,
    name: track.artist_name,
    imageUrl: track.artist_picture_url ?? null,
  });
  let albumId: string | null = null;

  if (track.album_id && track.album_title) {
    albumId = await upsertAlbumFromDeezer({
      album: {
        id: track.album_id,
        title: track.album_title,
        artist_name: track.artist_name,
        cover_url: track.cover_url,
        deezer_url: track.album_deezer_url ?? null,
        release_date: track.release_date ?? null,
        record_type: track.album_record_type ?? null,
      },
      artistId,
    });
  }

  const { data, error } = await supabase
    .from("entities")
    .update({
      title: track.title,
      artist_name: track.artist_name,
      artist_id: artistId ?? entity.artist_id,
      parent_album_id: albumId ?? entity.parent_album_id,
      cover_url: track.cover_url ?? entity.cover_url,
      deezer_url: track.deezer_url ?? entity.deezer_url,
    })
    .eq("id", entity.id)
    .eq("updated_at", entity.updated_at)
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  await enqueueRelatedTargets([
    ...(artistId ? [{ target_type: "artist" as const, target_id: artistId }] : []),
    ...(albumId ? [{ target_type: "entity" as const, target_id: albumId }] : []),
  ]);

  return data;
}

async function hydrateAlbumContext(entity: EntityRow, album: DeezerAlbumResult) {
  const supabase = supabaseAdmin();
  const artistId = await upsertArtistFromDeezer({
    providerId: album.artist_id,
    name: album.artist_name,
    imageUrl: null,
  });
  const { data, error } = await supabase
    .from("entities")
    .update({
      title: album.title,
      artist_name: album.artist_name,
      artist_id: artistId ?? entity.artist_id,
      cover_url: album.cover_url ?? entity.cover_url,
      deezer_url: album.deezer_url ?? entity.deezer_url,
      release_date: album.release_date ?? entity.release_date,
      record_type: album.record_type ?? entity.record_type,
    })
    .eq("id", entity.id)
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  await enqueueRelatedTargets(
    artistId ? [{ target_type: "artist", target_id: artistId }] : [],
  );

  return data;
}

async function hydrateEntityContext(job: CatalogJob, entity: EntityRow) {
  if (entity.provider !== "deezer") {
    return { entity, identifiers: {} };
  }

  if (entity.type === "track") {
    const track = await collectCatalogSource({
      source: "deezer",
      sourceEntityType: "track",
      lookup: entityLookup(entity, true),
      fetchSource: () => getDeezerTrack(entity.provider_id, { throwOnError: true, includeContributors: true }),
      normalize: normalizeDeezerTrack,
      persist: (observation) => persistSourceObservation(job, observation),
    });
    if (!track) return { entity, identifiers: {} };
    const hydrated = await hydrateTrackContext(entity, track);
    if (track.album_id) {
      await collectCatalogSource({
        source: "deezer",
        sourceEntityType: "album",
        lookup: entityLookup(hydrated),
        fetchSource: () => getDeezerAlbum(track.album_id!, { throwOnError: true }),
        normalize: normalizeDeezerAlbum,
        persist: (observation) => persistSourceObservation(job, observation),
      });
    }
    const facts = normalizeDeezerTrack(track).facts;
    const creditNames = providerMainCreditNames(track.artist_name, track.artist_id,
      facts.contributor_status, facts.contributor_ids, facts.contributor_names, facts.contributor_roles);
    return { entity: hydrated, identifiers: { isrc: track.isrc, durationSeconds: track.duration_seconds, creditNames } };
  }

  const album = await collectCatalogSource({
    source: "deezer",
    sourceEntityType: "album",
    lookup: entityLookup(entity),
    fetchSource: () => getDeezerAlbum(entity.provider_id, { throwOnError: true }),
    normalize: normalizeDeezerAlbum,
    persist: (observation) => persistSourceObservation(job, observation),
  });
  return { entity: album ? await hydrateAlbumContext(entity, album) : entity, identifiers: {} };
}

async function enrichArtist(job: CatalogJob, artist: ArtistRow, deadline: number) {
  const match = await withMusicBrainzLease(deadline, () => collectCatalogSource({
    source: "musicbrainz",
    sourceEntityType: "artist",
    lookup: {
      provider: artist.provider,
      providerId: artist.provider_id,
      type: "artist",
      title: artist.name,
      artistName: null,
      researchVersion: catalogResearchVersion,
    },
    fetchSource: () => findMusicBrainzArtist(artist.name),
    normalize: normalizeMusicBrainzArtist,
    persist: (observation) => persistSourceObservation(job, observation),
  }));
  const supabase = supabaseAdmin();
  const { error } = await supabase
    .from("artists")
    .update({
      musicbrainz_id: match?.id ?? artist.musicbrainz_id,
      musicbrainz_match_score: match?.score ?? null,
      artist_type: match?.type ?? artist.artist_type,
      country_code: match?.countryCode ?? artist.country_code,
      disambiguation: match?.disambiguation ?? artist.disambiguation,
      life_span_begin: match?.lifeSpanBegin ?? artist.life_span_begin,
      life_span_end: match?.lifeSpanEnd ?? artist.life_span_end,
      genres: match?.genres.length ? match.genres : artist.genres,
      musicbrainz_synced_at: new Date().toISOString(),
    })
    .eq("id", artist.id);

  if (error) {
    throw error;
  }
}

async function enrichEntity(job: CatalogJob, entity: EntityRow, deadline: number) {
  const { entity: hydratedEntity, identifiers } = await hydrateEntityContext(job, entity);
  const recordingIdentity = hydratedEntity.type === "track" ? {
    isrc: normalizeIsrc(identifiers.isrc),
    durationSeconds: isKnownRecordingDuration(identifiers.durationSeconds) ? identifiers.durationSeconds : null,
    ...(identifiers.creditNames !== undefined ? { creditNames: identifiers.creditNames } : {}),
  } : null;
  const collect = () => collectCatalogSource({
    source: "musicbrainz",
    sourceEntityType: hydratedEntity.type === "album" ? "release-group" : "recording",
    lookup: {
      ...entityLookup(hydratedEntity, hydratedEntity.provider !== "deezer"),
      ...(recordingIdentity ? { recordingIdentity } : {}),
    },
    fetchSource: () => hydratedEntity.type === "album"
      ? findMusicBrainzReleaseGroup(
          hydratedEntity.title,
          hydratedEntity.artist_name,
        )
      : findMusicBrainzRecording(
          hydratedEntity.title,
          hydratedEntity.artist_name,
          identifiers,
        ),
    normalize: normalizeMusicBrainzEntity,
    persist: (observation) => persistSourceObservation(job, observation),
  });
  // Insufficient provider identity still records a no-match observation, but
  // does not contend for the shared MusicBrainz network lease.
  const match = recordingIdentity && (!recordingIdentity.isrc || !recordingIdentity.durationSeconds || recordingIdentity.creditNames === null)
    ? await collect()
    : await withMusicBrainzLease(deadline, collect);
  const supabase = supabaseAdmin();
  const { error } = await supabase
    .from("entities")
    .update({
      musicbrainz_recording_id:
        hydratedEntity.type === "track"
          ? match?.id ?? null
          : hydratedEntity.musicbrainz_recording_id,
      musicbrainz_release_group_id:
        hydratedEntity.type === "album"
          ? match?.id ?? hydratedEntity.musicbrainz_release_group_id
          : hydratedEntity.musicbrainz_release_group_id,
      musicbrainz_match_score: match?.score ?? null,
      disambiguation: match?.disambiguation ?? (hydratedEntity.type === "track" ? null : hydratedEntity.disambiguation),
      first_release_date:
        match?.firstReleaseDate ?? (hydratedEntity.type === "track" ? null : hydratedEntity.first_release_date),
      record_type: match?.recordType ?? hydratedEntity.record_type,
      genres: match?.genres.length ? match.genres : hydratedEntity.type === "track" ? [] : hydratedEntity.genres,
      musicbrainz_synced_at: new Date().toISOString(),
    })
    .eq("id", hydratedEntity.id)
    .eq("updated_at", hydratedEntity.updated_at)
    .select("id")
    .single();

  if (error) {
    throw error;
  }
}

async function markJobComplete(jobId: string) {
  const supabase = supabaseAdmin();
  const { error } = await supabase
    .from("catalog_enrichment_jobs")
    .update({ status: "complete", last_error: null })
    .eq("id", jobId);

  if (error) {
    throw error;
  }
}

async function markJobFailed(job: CatalogJob, error: unknown) {
  const supabase = supabaseAdmin();
  const retryMinutes = Math.min(24 * 60, 15 * 2 ** Math.max(0, job.attempts - 1));
  const message = error instanceof Error ? error.message : "Unknown enrichment error";
  const { error: updateError } = await supabase
    .from("catalog_enrichment_jobs")
    .update({
      status: "failed",
      last_error: message.slice(0, 500),
      next_attempt_at: new Date(Date.now() + retryMinutes * 60_000).toISOString(),
    })
    .eq("id", job.job_id);

  if (updateError) {
    console.error("[catalog.enrichment] failed to persist retry state", {
      jobId: job.job_id,
      message: updateError.message,
    });
  }
}

async function claimJob(jobId?: string) {
  const supabase = supabaseAdmin();
  const { data, error } = await supabase.rpc("claim_catalog_enrichment_job", { p_job_id: jobId });

  if (error) {
    throw error;
  }

  return data[0] ?? null;
}

async function prepareJobs() {
  const supabase = supabaseAdmin();
  const { data, error } = await supabase.rpc(
    "prepare_catalog_enrichment_jobs",
  );

  if (error) {
    throw error;
  }

  return data ?? 0;
}

async function processJob(job: CatalogJob, deadline: number) {
  const supabase = supabaseAdmin();

  if (job.target_type === "artist") {
    const { data, error } = await supabase
      .from("artists")
      .select("*")
      .eq("id", job.target_id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (data) {
      await enrichArtist(job, data, deadline);
    }
  } else if (job.target_type === "entity") {
    const { data, error } = await supabase
      .from("entities")
      .select("*")
      .eq("id", job.target_id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (data) {
      await enrichEntity(job, data, deadline);
    }
  } else {
    throw new Error(`Unsupported catalog target: ${job.target_type}`);
  }

  await markJobComplete(job.job_id);
}

async function runClaimedJob(job: CatalogJob, deadline: number) {
  try {
    await processJob(job, deadline);
    return "completed" as const;
  } catch (error) {
    if (error instanceof CatalogResearchDeferred) {
      const { error: updateError } = await supabaseAdmin()
        .from("catalog_enrichment_jobs")
        .update({
          status: "pending",
          attempts: job.attempts - 1,
          next_attempt_at: new Date(Date.now() + 30_000).toISOString(),
        })
        .eq("id", job.job_id);
      if (updateError) throw updateError;
      return "deferred" as const;
    }
    await markJobFailed(job, error);
    console.error("[catalog.enrichment] job failed", {
      jobId: job.job_id,
      targetType: job.target_type,
    });
    return "failed" as const;
  }
}

export async function processCatalogResearchJob(jobId: string, deadline: number) {
  if (Date.now() + 30_000 >= deadline) return;
  const job = await claimJob(jobId);
  if (job) await runClaimedJob(job, deadline);
}

export async function processCatalogEnrichmentBatch(limit = 8) {
  const deadline = Date.now() + 50_000;
  const safeLimit = Math.max(1, Math.min(24, Math.floor(limit)));
  const prepared = await prepareJobs();
  const result = { prepared, completed: 0, failed: 0, deferred: 0 };

  for (let index = 0; index < safeLimit && Date.now() + 30_000 < deadline; index += 1) {
    const job = await claimJob();
    if (!job) break;
    const outcome = await runClaimedJob(job, deadline);
    result[outcome] += 1;
    if (outcome === "deferred") break;
  }
  return result;
}
