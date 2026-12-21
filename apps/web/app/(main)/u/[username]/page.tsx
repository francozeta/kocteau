import type { Metadata } from "next";
import { notFound } from "next/navigation";
import JsonLd from "@/components/shared/json-ld";
import ProfilePageHeader from "@/components/profile/profile-page-header";
import { reviewColumn, reviewStack } from "@/components/reviews/review-layout";
import type { ReviewCardAuthor } from "@/components/reviews/review-card";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { FeedReviewCard } from "@/components/reviews/review-route-cards-server";
import { getCurrentUserId } from "@/lib/auth/server";
import { getV0ReferralUrl } from "@/lib/creator-perks";
import { createPageMetadata, createProfileDescription } from "@/lib/metadata";
import { getPublicCreatorPerk } from "@/lib/queries/creator-perks";
import {
  getProfilePublicBundle,
  getPublicProfileByUsername,
  getProfilePageBundle,
  type ProfileReview,
} from "@/lib/queries/profiles";
import { getViewerFollowsProfile } from "@/lib/queries/profile-follows";
import { isPublicReviewIndexable } from "@/lib/reviews/public-content";
import { buildProfilePageJsonLd } from "@/lib/structured-data";

function applyViewerStateToReview(
  review: ProfileReview,
  likedReviewIds: Set<string>,
  bookmarkedReviewIds: Set<string>,
) {
  return {
    ...review,
    viewer_has_liked: likedReviewIds.has(review.id),
    viewer_has_bookmarked: bookmarkedReviewIds.has(review.id),
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  // Metadata generation must not turn an origin failure into a missing
  // profile, or preempt the route-level recoverable error boundary.
  let publicBundle;
  try {
    publicBundle = await getProfilePublicBundle(username);
  } catch {
    return createPageMetadata({
      title: "Profile temporarily unavailable",
      path: `/u/${username}`,
      noIndex: true,
    });
  }

  if (!publicBundle) {
    notFound();
  }

  const profile = publicBundle.profile;
  const title = profile.display_name
    ? `${profile.display_name} (@${profile.username})`
    : `@${profile.username}`;
  const hasIndexableReview = [
    ...(publicBundle.pinnedReview ? [publicBundle.pinnedReview] : []),
    ...publicBundle.reviews,
  ].some(isPublicReviewIndexable);

  return createPageMetadata({
    title,
    description: createProfileDescription(
      profile.username,
      profile.display_name,
      profile.bio,
    ),
    path: `/u/${profile.username}`,
    image: `/api/og/profile/${profile.username}`,
    noIndex: !hasIndexableReview,
  });
}

export default async function UserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const viewer = getCurrentUserId();
  const identity = getPublicProfileByUsername(username);
  // Perks and follow state need only the identity, never the review list.
  const [userId, bundle, creatorPerk, isFollowing] = await Promise.all([
    viewer,
    getProfilePageBundle(username, viewer),
    identity.then((profile) => profile && getPublicCreatorPerk(profile.id)),
    Promise.all([viewer, identity]).then(([id, profile]) =>
      id && profile && id !== profile.id ? getViewerFollowsProfile(id, profile.id) : false,
    ),
  ]);
  if (!bundle) notFound();

  const { profile, pinnedReview, reviews, likedReviewIds, bookmarkedReviewIds } = bundle;
  const isOwnProfile = userId === profile.id;
  const orderedReviews = pinnedReview ? [pinnedReview, ...reviews] : reviews;
  const totalReviews = orderedReviews.length;
  const memberSince = new Date(profile.created_at).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
  });
  const profileAuthor: ReviewCardAuthor = {
    id: profile.id,
    username: profile.username,
    display_name: profile.display_name,
    avatar_url: profile.avatar_url,
  };

  return (
    <div className={`${reviewColumn} space-y-4 sm:space-y-5`}>
      <JsonLd
        data={buildProfilePageJsonLd({
          profile,
          reviewCount: totalReviews,
        })}
        id="profile-structured-data"
      />
      <ProfilePageHeader
        profile={{
          id: profile.id,
          username: profile.username,
          display_name: profile.display_name,
          avatar_url: profile.avatar_url,
          bio: profile.bio,
          spotify_url: profile.spotify_url,
          apple_music_url: profile.apple_music_url,
          deezer_url: profile.deezer_url,
          is_official: profile.is_official,
          official_label: profile.official_label,
        }}
        totalReviews={totalReviews}
        memberSince={memberSince}
        isOwnProfile={isOwnProfile}
        isFollowing={isFollowing}
        isAuthenticated={Boolean(userId)}
        creatorPerk={
          creatorPerk
            ? {
                unlockedAt: creatorPerk.unlocked_at,
                v0ReferralUrl: isOwnProfile ? getV0ReferralUrl() : null,
              }
            : null
        }
      />

      {totalReviews ? (
        <section aria-label="Reviews" className={reviewStack}>
          {orderedReviews.map((review, index) => (
            <FeedReviewCard
              key={review.id}
              review={applyViewerStateToReview(review, likedReviewIds, bookmarkedReviewIds)}
              entity={review.entities}
              author={profileAuthor}
              imagePriority={index === 0}
              isAuthenticated={Boolean(userId)}
              canManage={isOwnProfile}
            />
          ))}
        </section>
      ) : (
        <Empty className="py-10">
          <EmptyHeader>
            <EmptyTitle>No reviews yet</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
    </div>
  );
}
