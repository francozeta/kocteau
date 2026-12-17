import "server-only";

import { after } from "next/server";
import type { Json } from "@/lib/supabase/database.types";
import type { supabaseServer } from "@/lib/supabase/server";
import type { AnalyticsEventInput } from "@/lib/validation/schemas";

type SupabaseServerClient = Awaited<ReturnType<typeof supabaseServer>>;

type TrackServerAnalyticsEventOptions = AnalyticsEventInput & {
  userId: string;
};

type TrackServerAnalyticsEventsOptions = {
  userId: string;
  events: AnalyticsEventInput[];
};

export async function trackServerAnalyticsEvents(
  supabase: SupabaseServerClient,
  { userId, events }: TrackServerAnalyticsEventsOptions,
) {
  if (process.env.NEXT_PUBLIC_KOCTEAU_ANALYTICS_ENABLED !== "1" || events.length === 0) {
    return;
  }

  const rows = events.map(({ eventType, source, metadata }) => ({
    user_id: userId,
    event_type: eventType,
    source,
    metadata: metadata as Json,
  }));

  after(async () => {
    try {
      const supabaseResult = await supabase.from("analytics_events").insert(rows);

      if (supabaseResult.error) {
        console.warn("[analytics.trackServerAnalyticsEvents] skipped", {
          eventCount: events.length,
          code: supabaseResult.error.code ?? null,
          message: supabaseResult.error.message ?? null,
        });
      }
    } catch (error) {
      console.warn("[analytics.trackServerAnalyticsEvents] failed", {
        eventCount: events.length,
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });
}

export async function trackServerAnalyticsEvent(
  supabase: SupabaseServerClient,
  {
    userId,
    eventType,
    source,
    metadata,
  }: TrackServerAnalyticsEventOptions,
) {
  return trackServerAnalyticsEvents(supabase, {
    userId,
    events: [{ eventType, source, metadata }],
  });
}
