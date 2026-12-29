import { supabasePublic } from "@/lib/supabase/public";
import { serveReviewDocument, type PublicReviewRow } from "@/lib/publication/review-document";

import { createReviewAdmission } from "@/lib/publication/review-index";
import { reviewIndexSnapshot } from "@/lib/publication/review-index.generated";

const admit = createReviewAdmission(reviewIndexSnapshot);
export const dynamic = "force-dynamic";
async function readReview(id: string, signal: AbortSignal) {
  const { data, error } = await supabasePublic().from("reviews")
    .select("id,title,body,rating,created_at,updated_at,author:profiles!reviews_author_id_fkey(username,display_name,onboarded),entities(id,type,title,artist_name)")
    .eq("short_id", id).limit(2).abortSignal(signal).returns<PublicReviewRow[]>();
  if (error) throw error;
  return data ?? [];
}
export function GET(request: Request) { return serveReviewDocument(request, readReview, admit); }
export function HEAD(request: Request) { return serveReviewDocument(request, readReview, admit); }
