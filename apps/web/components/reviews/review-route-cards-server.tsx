import type { ComponentPropsWithoutRef } from "react";
import Link from "next/link";
import type { EditReviewDialogSeed } from "@/components/reviews/edit-review-dialog";
import ReviewCard, {
  getReviewCardCopyTone,
  ReviewCardEntityCover,
  ReviewCardEntitySummary,
  type ReviewCardAuthor,
  type ReviewCardData,
  type ReviewCardDisplayOptions,
  type ReviewCardEntity,
} from "@/components/reviews/review-card";
import ReviewActionsMenu from "@/components/reviews/review-actions-menu";
import ReviewCardInteractionBar from "@/components/reviews/review-card-interaction-bar";
import { getCurrentViewerProfile } from "@/lib/auth/server";
import { buildEntityCanonicalPath, buildReviewCanonicalPath } from "@/lib/seo-routes";

export type ReviewCardBehaviorOptions = {
  prefetchAuthor?: boolean;
  showHeaderActions?: boolean;
  showInteractionBar?: boolean;
  openReviewLink?: boolean;
  commentInlineTarget?: {
    targetId: string;
    composerId?: string;
  } | null;
};

export type ReviewCardPermissions = {
  isAuthenticated?: boolean;
  canManage?: boolean;
};

type RoutedReviewCardProps = {
  review: ReviewCardData;
  entity: ReviewCardEntity | null;
  author?: ReviewCardAuthor | null;
  display?: ReviewCardDisplayOptions;
  behavior?: ReviewCardBehaviorOptions;
  permissions?: ReviewCardPermissions;
};

type ReviewCardRouteProps = {
  review: ReviewCardData;
  entity: ReviewCardEntity | null;
  author?: ReviewCardAuthor | null;
  isAuthenticated?: boolean;
  canManage?: boolean;
};

type FeedReviewCardProps = ReviewCardRouteProps & {
  featured?: boolean;
  showInteractionBar?: boolean;
};

type ProfileReviewCardProps = ReviewCardRouteProps & {
  featured?: boolean;
};

function buildFeedReviewCardDisplay(
  featured = false,
): ReviewCardDisplayOptions {
  return {
    featured,
    bodyClampLines: 4,
    entityMode: "cover",
  };
}

function buildTrackReviewCardDisplay(): ReviewCardDisplayOptions {
  return {
    bodyClampLines: 4,
    showEntity: false,
  };
}

function buildReviewPageCardDisplay(): ReviewCardDisplayOptions {
  return {
    entityMode: "cover",
    entityHeadingLevel: 1,
  };
}

function getAuthorLabel(author: ReviewCardAuthor | null | undefined) {
  return author?.display_name ?? (author ? `@${author.username}` : "Unknown user");
}

function getReviewLinkLabel(
  entity: ReviewCardEntity | null,
  author: ReviewCardAuthor | null | undefined,
) {
  const subject = entity?.title ? `${entity.title} review` : "review";

  return `Open ${subject} by ${getAuthorLabel(author)}`;
}

function LinkedAuthorName({ author, prefetch }: { author: ReviewCardAuthor; prefetch?: boolean }) {
  return (
    <Link
      href={`/u/${author.username}`}
      prefetch={prefetch}
      data-prevent-review-link="true"
      className="relative z-[2] text-xs font-medium text-foreground transition-colors hover:underline sm:text-sm"
    >
      {getAuthorLabel(author)}
    </Link>
  );
}

export function createReviewEditSeed(
  review: ReviewCardData,
  entity: ReviewCardEntity | null,
  canManage: boolean,
): EditReviewDialogSeed | null {
  if (
    !canManage ||
    entity?.provider !== "deezer" ||
    !entity.provider_id ||
    entity.type !== "track"
  ) {
    return null;
  }

  return {
    initialSelection: {
      provider: "deezer",
      provider_id: entity.provider_id,
      type: "track",
      title: entity.title,
      artist_name: entity.artist_name,
      cover_url: entity.cover_url,
      deezer_url: entity.deezer_url ?? null,
      entity_id: entity.id,
    },
    initialTitle: review.title ?? "",
    initialBody: review.body ?? "",
    initialRating: review.rating,
    initialPinned: Boolean(review.is_pinned),
  };
}

function LinkedEntitySummary({
  entity,
  mode,
  priority = false,
  tone = "default",
  headingLevel,
}: {
  entity: ReviewCardEntity | null;
  mode: "full" | "inline" | "cover";
  priority?: boolean;
  tone?: "default" | "balanced";
  headingLevel?: 1 | 2 | 3;
}) {
  if (!entity) {
    return null;
  }

  return (
    <div data-prevent-review-link="true" className="relative z-[2]">
      <Link href={buildEntityCanonicalPath(entity)} className="block">
        <ReviewCardEntitySummary
          entity={entity}
          mode={mode}
          interactive
          priority={priority}
          tone={tone}
          headingLevel={headingLevel}
        />
      </Link>
    </div>
  );
}

function LinkedEntityCover({
  entity,
  priority = false,
}: {
  entity: ReviewCardEntity | null;
  priority?: boolean;
}) {
  if (!entity) {
    return null;
  }

  return (
    <div data-prevent-review-link="true" className="relative z-[2]">
      <Link href={buildEntityCanonicalPath(entity)} className="block">
        <ReviewCardEntityCover entity={entity} priority={priority} />
      </Link>
    </div>
  );
}

async function RoutedReviewCardServer({
  review,
  entity,
  author = null,
  display,
  behavior,
  permissions,
}: RoutedReviewCardProps) {
  const { entityMode = "full" } = display ?? {};
  const entityHeadingLevel = display?.entityHeadingLevel;
  const entityPriority = Boolean(display?.featured || display?.imagePriority);
  const copyTone = getReviewCardCopyTone(review);
  const { isAuthenticated = false, canManage = false } = permissions ?? {};
  const canUseReviewMenus = isAuthenticated || canManage;
  const {
    prefetchAuthor,
    showHeaderActions = canUseReviewMenus,
    showInteractionBar = true,
    openReviewLink = true,
    commentInlineTarget = null,
  } = behavior ?? {};
  const viewerProfile =
    isAuthenticated && showInteractionBar
      ? await getCurrentViewerProfile()
      : null;
  const editSeed = createReviewEditSeed(review, entity, canManage);
  const rootProps: ComponentPropsWithoutRef<"article"> = {
    id: `review-${review.id}`,
  };
  const initialBookmarked = Boolean(review.viewer_has_bookmarked);
  const entityPath = entity ? buildEntityCanonicalPath(entity) : null;
  const reviewPath = buildReviewCanonicalPath({ id: review.id, entities: entity });

  const card = (
    <ReviewCard
      review={review}
      entity={entity}
      author={author}
      display={display}
      rootProps={rootProps}
      reviewHref={openReviewLink ? reviewPath : null}
      reviewLinkLabel={getReviewLinkLabel(entity, author)}
      slots={{
        authorName: author ? <LinkedAuthorName author={author} prefetch={prefetchAuthor} /> : undefined,
        entity: entity ? (
          <LinkedEntitySummary
            entity={entity}
            mode={entityMode}
            priority={entityPriority}
            tone={copyTone}
            headingLevel={entityHeadingLevel}
          />
        ) : undefined,
        entityCover:
          entity && entityMode === "cover" ? (
            <LinkedEntityCover entity={entity} priority={entityPriority} />
          ) : undefined,
        headerActions: showHeaderActions ? (
          <ReviewActionsMenu
            reviewId={review.id}
            reviewTitle={review.title}
            entityTitle={entity?.title ?? null}
            entityId={entity?.id ?? null}
            reviewPath={reviewPath}
            entityPath={entityPath}
            canManage={canManage}
            editSeed={editSeed}
            initialBookmarked={initialBookmarked}
            isAuthenticated={isAuthenticated}
          />
        ) : null,
        footer: showInteractionBar ? (
          <ReviewCardInteractionBar
            reviewId={review.id}
            likesCount={review.likes_count}
            commentsCount={review.comments_count}
            viewerHasLiked={Boolean(review.viewer_has_liked)}
            viewerHasBookmarked={Boolean(review.viewer_has_bookmarked)}
            isAuthenticated={isAuthenticated}
            commentInlineTarget={commentInlineTarget}
            viewer={
              viewerProfile
                ? {
                    id: viewerProfile.id,
                    username: viewerProfile.username,
                    display_name: viewerProfile.display_name,
                    avatar_url: viewerProfile.avatar_url,
                  }
                : null
            }
          />
        ) : null,
      }}
    />
  );

  return card;
}

export async function FeedReviewCard({
  review,
  entity,
  author = null,
  isAuthenticated = false,
  canManage = false,
  featured = false,
  showInteractionBar = true,
}: FeedReviewCardProps) {
  return (
    <RoutedReviewCardServer
      review={review}
      entity={entity}
      author={author}
      display={buildFeedReviewCardDisplay(featured)}
      behavior={{ showInteractionBar }}
      permissions={{ isAuthenticated, canManage }}
    />
  );
}

export async function TrackReviewCard({
  review,
  entity,
  author = null,
  isAuthenticated = false,
  canManage = false,
}: ReviewCardRouteProps) {
  return (
    <RoutedReviewCardServer
      review={review}
      entity={entity}
      author={author}
      display={buildTrackReviewCardDisplay()}
      behavior={{ prefetchAuthor: false }}
      permissions={{ isAuthenticated, canManage }}
    />
  );
}

export async function ProfileReviewCard({
  review,
  entity,
  author = null,
  isAuthenticated = false,
  canManage = false,
  featured = false,
}: ProfileReviewCardProps) {
  return (
    <RoutedReviewCardServer
      review={review}
      entity={entity}
      author={author}
      display={buildFeedReviewCardDisplay(featured)}
      permissions={{ isAuthenticated, canManage }}
    />
  );
}

export async function ReviewPageCard({
  review,
  entity,
  author = null,
  isAuthenticated = false,
  canManage = false,
}: ReviewCardRouteProps) {
  return (
    <RoutedReviewCardServer
      review={review}
      entity={entity}
      author={author}
      display={buildReviewPageCardDisplay()}
      behavior={{
        showHeaderActions: false,
        openReviewLink: false,
        commentInlineTarget: {
          targetId: "review-replies",
          composerId: "review-reply-composer",
        },
      }}
      permissions={{ isAuthenticated, canManage }}
    />
  );
}
