import { NextResponse } from "next/server";
import { getReviewPageBundle } from "@/lib/queries/reviews";
import { getCurrentUserId } from "@/lib/auth/server";
import { reviewIdParamsSchema } from "@/lib/validation/schemas";
import { validationErrorResponse } from "@/lib/validation/server";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ reviewId: string }> },
) {
  const paramsResult = reviewIdParamsSchema.safeParse(await params);

  if (!paramsResult.success) {
    return validationErrorResponse(paramsResult.error, "Invalid review id.");
  }

  const { reviewId } = paramsResult.data;
  const userId = await getCurrentUserId();
  let bundle;
  try {
    bundle = await getReviewPageBundle(reviewId, userId);
  } catch {
    return NextResponse.json(
      { error: "Review temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "3" } },
    );
  }

  if (!bundle) {
    return NextResponse.json({ error: "Review not found." }, { status: 404 });
  }

  return NextResponse.json({
    review: {
      ...bundle.review,
      viewer_has_liked: bundle.liked,
      viewer_has_bookmarked: bundle.bookmarked,
    },
  }, { headers: { "Cache-Control": "private, no-store" } });
}
