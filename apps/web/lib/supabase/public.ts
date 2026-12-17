import "server-only";

import { PostgrestClient } from "@supabase/postgrest-js";
import { createPublicReadFetch } from "./public-fetch";
import { reportPublicRead } from "@/lib/perf";
import type { Database } from "./database.types";
import { getSupabasePublishableKey, getSupabaseUrl } from "./env";

import { createRuntimeResource } from "../runtime/request-scope";

export const supabasePublic = createRuntimeResource(() => {
    const key = getSupabasePublishableKey();
    return new PostgrestClient<Database>(
      getSupabaseUrl().replace(/\/+$/, "") + "/rest/v1",
      {
        headers: { apikey: key, Authorization: "Bearer " + key },
        retry: false,
        fetch: createPublicReadFetch({ onRead: reportPublicRead }),
      },
    );
});
