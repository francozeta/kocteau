import { writeFile, rename } from "node:fs/promises";
import { PostgrestClient } from "@supabase/postgrest-js";
import { buildReviewIndexSnapshot, reviewIndexLimit, type ReviewIndexSnapshot } from "../lib/publication/review-index";

const target = new URL("../lib/publication/review-index.generated.ts", import.meta.url);
const temporary = new URL(target.href + ".tmp");
async function writeSnapshot(snapshot: ReviewIndexSnapshot | null) {
  await writeFile(temporary, 'import type { ReviewIndexSnapshot } from "./review-index";\nexport const reviewIndexSnapshot: ReviewIndexSnapshot | null = ' + JSON.stringify(snapshot) + ';\n');
  await rename(temporary, target);
}

async function main() {
  // Never reuse an earlier build artifact after an incomplete read.
  await writeSnapshot(null);
  if (process.env.NEXT_PUBLIC_SITE_URL !== "https://core-integrity-kocteau.francozeta.workers.dev") {
    console.log("[publication-index] disabled outside core preview");
    return;
  }
  try {
    const origin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ?? "";
    if (origin.protocol !== "https:" || origin.username || origin.password ||
        !origin.hostname.endsWith(".supabase.co") || !key.startsWith("sb_publishable_")) {
      throw new Error("Public preview configuration required");
    }
    const client = new PostgrestClient(origin.origin + "/rest/v1", {
      headers: { apikey: key, Authorization: "Bearer " + key }, retry: false,
    });
    const { data, count, error } = await client.from("reviews")
      .select("short_id", { count: "exact" }).order("short_id").limit(reviewIndexLimit + 1)
      .abortSignal(AbortSignal.timeout(10_000));
    if (error || count === null) throw new Error("Index source unavailable");
    const snapshot = buildReviewIndexSnapshot(data, count, Date.now());
    await writeSnapshot(snapshot);
    console.log("[publication-index] ready; identities=" + snapshot.ids.length);
  } catch {
    // The existing HTML application remains deployable; only the pilot closes.
    console.warn("[publication-index] unavailable; Markdown preview disabled");
  }
}
await main();
