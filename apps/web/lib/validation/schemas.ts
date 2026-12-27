import { z } from "zod";
import {
  analyticsAcceptedEventTypes,
  getCanonicalAnalyticsEventType,
  isAllowedAnalyticsMetadataKey,
} from "@/lib/analytics/events";
import { searchableEntityTypes, searchScopes, searchSources } from "@/lib/search-types";
import { editorialCandidateStatuses } from "@/lib/starter/candidate-queue";
import {
  curatorAvailabilityValues,
  curatorDecisionStatuses,
} from "@/lib/curators";
import { tasteOnboardingMaxTags, tasteOnboardingMinTags } from "@/lib/taste";
import { entityLibraryItemTypes } from "@/lib/library/entity-library";

function optionalTrimmedString(maxLength: number) {
  return z
    .string()
    .trim()
    .max(maxLength, `Must be ${maxLength} characters or fewer.`)
    .transform((value) => value || null)
    .nullable()
    .optional()
    .transform((value) => value ?? null);
}

function optionalUrl(label: string) {
  return z
    .string()
    .trim()
    .transform((value, ctx) => {
      if (!value) {
        return null;
      }

      const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`;

      try {
        return new URL(withProtocol).toString();
      } catch {
        ctx.addIssue({
          code: "custom",
          message: `${label} must be a valid URL.`,
        });
        return z.NEVER;
      }
    })
    .nullable()
    .optional()
    .transform((value) => value ?? null);
}

export const reviewIdParamsSchema = z.object({
  reviewId: z.string().uuid("Invalid review id."),
});

export const reviewCommentParamsSchema = reviewIdParamsSchema.extend({
  commentId: z.string().uuid("Invalid comment id."),
});

export const profileIdParamsSchema = z.object({
  profileId: z.string().uuid("Invalid profile id."),
});

export const notificationParamsSchema = z.object({
  notificationId: z.string().uuid("Invalid notification id."),
});

export const notificationsListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(25),
});

export const recentTracksQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(24).default(12),
});

export const deezerSearchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(80, "Search queries can be up to 80 characters.")
    .optional()
    .transform((value) => value ?? ""),
  type: z.enum(searchableEntityTypes).optional().default("track"),
});

export const kocteauSearchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(80, "Search queries can be up to 80 characters.")
    .optional()
    .transform((value) => value ?? ""),
  type: z.enum(searchScopes).optional().default("all"),
  source: z.enum(searchSources).optional().default("all"),
});

export const starterCandidateQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, "Use at least 2 characters.")
    .max(80, "Search queries can be up to 80 characters."),
  mode: z.enum(["related-seed", "deep-cut"]).optional().default("related-seed"),
  limit: z.coerce.number().int().min(1).max(12).optional().default(8),
});

export const editorialCandidateListQuerySchema = z.object({
  status: z.enum(editorialCandidateStatuses).optional().default("queued"),
  limit: z.coerce.number().int().min(1).max(30).optional().default(12),
});

export const starterTrackListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(60).optional().default(24),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

const editorialCandidateMetadataSchema = z
  .record(
    z.string().max(48),
    z.union([
      z.string().max(240),
      z.number().finite(),
      z.boolean(),
      z.null(),
    ]),
  )
  .optional()
  .default({});

export const editorialCandidateUpsertSchema = z.object({
  provider: z.literal("deezer"),
  provider_id: z.string().trim().min(1, "Missing provider track id."),
  type: z.literal("track"),
  title: z.string().trim().min(1, "Track title is required.").max(160, "Track title is too long."),
  artist_name: optionalTrimmedString(160),
  cover_url: z.string().trim().url("Cover URL must be valid.").nullable().optional().transform((value) => value ?? null),
  deezer_url: z.string().trim().url("Deezer URL must be valid.").nullable().optional().transform((value) => value ?? null),
  source: z.enum([
    "related-seed",
    "deep-cut",
    "manual",
    "system-signal",
    "external-source",
  ]),
  source_label: z.string().trim().min(2).max(48),
  seed_label: optionalTrimmedString(120),
  tier: z.enum(["emerging", "undercovered", "familiar", "deep-cut", "obvious"]),
  reason: optionalTrimmedString(240),
  score: z.number().finite().min(-1000).max(1000).optional().default(0),
  metadata: editorialCandidateMetadataSchema,
});

export const editorialCandidateDecisionSchema = z.object({
  id: z.string().uuid("Invalid editorial candidate id."),
  status: z.enum(editorialCandidateStatuses),
  decision_note: optionalTrimmedString(240),
  starter_track_id: z.string().uuid("Invalid starter track id.").nullable().optional().transform((value) => value ?? null),
});

export const curatorApplicationSchema = z.object({
  taste_focus: z
    .string()
    .trim()
    .min(20, "Tell us a little more about the music you follow.")
    .max(600, "Keep your taste focus to 600 characters or fewer."),
  motivation: z
    .string()
    .trim()
    .min(40, "Tell us a little more about the perspective you would bring.")
    .max(1200, "Keep your note to 1,200 characters or fewer."),
  sample_links: z
    .array(
      z
        .string()
        .trim()
        .max(500, "Links must be 500 characters or fewer.")
        .url("Use a complete, valid URL.")
        .refine(
          (value) => ["http:", "https:"].includes(new URL(value).protocol),
          "Use an http or https URL.",
        ),
    )
    .max(3, "Add up to three links.")
    .transform((links) => Array.from(new Set(links))),
  availability: z.enum(curatorAvailabilityValues),
});

export const curatorApplicationDecisionSchema = z.object({
  id: z.string().uuid("Invalid curator application id."),
  status: z.enum(curatorDecisionStatuses),
  decision_note: optionalTrimmedString(600),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").transform((value) => value.toLowerCase()),
  password: z.string().min(1, "Enter your password."),
});

export const signupSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters.")
    .max(72, "Password must be 72 characters or fewer."),
});

export const authEmailSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").transform((value) => value.toLowerCase()),
});

export const otpCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code from your email."),
});

export const profileEditorSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,20}$/, "Username must be 3-20 characters and use only a-z, 0-9, and _."),
  display_name: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(40, "Display name must be 40 characters or fewer."),
  bio: z
    .string()
    .trim()
    .max(280, "Bio must be 280 characters or fewer.")
    .transform((value) => value || null),
  spotify_url: optionalUrl("Spotify URL"),
  apple_music_url: optionalUrl("Apple Music URL"),
  deezer_url: optionalUrl("Deezer URL"),
});

export const tasteOnboardingSchema = z.object({
  tagIds: z
    .array(z.string().uuid("Invalid taste tag."))
    .superRefine((tagIds, ctx) => {
      const uniqueTagCount = new Set(tagIds).size;

      if (uniqueTagCount < tasteOnboardingMinTags) {
        ctx.addIssue({
          code: "custom",
          message: `Choose at least ${tasteOnboardingMinTags} taste tags.`,
        });
      }

      if (uniqueTagCount > tasteOnboardingMaxTags) {
        ctx.addIssue({
          code: "custom",
          message: `Choose ${tasteOnboardingMaxTags} taste tags or fewer.`,
        });
      }
    })
    .transform((tagIds) => Array.from(new Set(tagIds))),
});

export const createReviewSchema = z.object({
  provider: z.literal("deezer"),
  provider_id: z.string().trim().regex(/^[1-9][0-9]{0,19}$/, "Invalid provider track id."),
  type: z.enum(["track", "album"]),
  title: z.string().trim().min(1, "Track title is required.").max(160, "Track title is too long."),
  artist_name: optionalTrimmedString(160),
  artist_provider_id: optionalTrimmedString(40),
  artist_picture_url: z.string().trim().url("Artist image URL must be valid.").nullable().optional().transform((value) => value ?? null),
  album_provider_id: optionalTrimmedString(40),
  album_title: optionalTrimmedString(160),
  album_cover_url: z.string().trim().url("Album cover URL must be valid.").nullable().optional().transform((value) => value ?? null),
  album_deezer_url: z.string().trim().url("Album URL must be valid.").nullable().optional().transform((value) => value ?? null),
  album_release_date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Album release date must use YYYY-MM-DD.").nullable().optional().transform((value) => value ?? null),
  album_record_type: optionalTrimmedString(40),
  cover_url: z.string().trim().url("Cover URL must be valid.").nullable().optional().transform((value) => value ?? null),
  deezer_url: z.string().trim().url("Deezer URL must be valid.").nullable().optional().transform((value) => value ?? null),
  review_title: optionalTrimmedString(120),
  review_body: optionalTrimmedString(2000),
  rating: z.preprocess(
    (value) => (value === null ? undefined : value),
    z
      .number({ error: "A rating is required." })
      .min(0.5, "Rating must be at least 0.5.")
      .max(5, "Rating must be 5 or less.")
      .multipleOf(0.5, "Rating must use 0.5 steps."),
  ),
  is_pinned: z.boolean().optional().default(false),
});

const libraryEntitySchema = z.object({
  id: z.string().uuid("Invalid entity id.").nullable().optional().transform((value) => value ?? null),
  provider: z.literal("deezer"),
  provider_id: z.string().trim().regex(/^[1-9][0-9]{0,19}$/, "Invalid provider track id."),
  type: z.literal("track"),
  title: z.string().trim().min(1, "Track title is required.").max(160, "Track title is too long."),
  artist_name: optionalTrimmedString(160),
  cover_url: z.string().trim().url("Cover URL must be valid.").nullable().optional().transform((value) => value ?? null),
  deezer_url: z.string().trim().url("Deezer URL must be valid.").nullable().optional().transform((value) => value ?? null),
});

export const entityLibraryMutationSchema = z.object({
  entity: libraryEntitySchema,
  itemType: z.enum(entityLibraryItemTypes),
  active: z.boolean(),
  source: z
    .string()
    .trim()
    .regex(/^[a-z0-9_:-]{2,80}$/, "Invalid library source.")
    .optional()
    .default("track:hero"),
});

export const starterTrackUpsertSchema = z.object({
  provider: z.literal("deezer"),
  provider_id: z.string().trim().min(1, "Missing provider track id."),
  type: z.literal("track"),
  title: z.string().trim().min(1, "Track title is required.").max(160, "Track title is too long."),
  artist_name: optionalTrimmedString(160),
  cover_url: z.string().trim().url("Cover URL must be valid.").nullable().optional().transform((value) => value ?? null),
  deezer_url: z.string().trim().url("Deezer URL must be valid.").nullable().optional().transform((value) => value ?? null),
  prompt: optionalTrimmedString(160),
  editorial_note: optionalTrimmedString(240),
  is_featured: z.boolean().optional().default(false),
  is_active: z.boolean().optional().default(true),
  tag_ids: z
    .array(z.string().uuid("Invalid starter tag."))
    .max(12, "Choose 12 starter signals or fewer.")
    .optional()
    .default([]),
  collection_slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Collection slug is invalid.")
    .optional()
    .default("starter-picks"),
});

export const starterTrackArchiveSchema = z.object({
  id: z.string().uuid("Invalid starter track id."),
});

export const starterPreferenceTagSchema = z.object({
  label: z.string().trim().min(2, "Tag label is required.").max(32, "Tag label is too long."),
  kind: z.enum(["genre", "mood", "scene", "style", "era", "format"]),
  description: optionalTrimmedString(140),
  is_featured: z.boolean().optional().default(true),
});

export const starterPreferenceTagUpdateSchema = starterPreferenceTagSchema.extend({
  id: z.string().uuid("Invalid starter tag id."),
});

export const updateReviewSchema = z.object({
  review_title: optionalTrimmedString(120),
  review_body: optionalTrimmedString(2000),
  rating: z.preprocess(
    (value) => (value === null ? undefined : value),
    z
      .number({ error: "A rating is required." })
      .min(0.5, "Rating must be at least 0.5.")
      .max(5, "Rating must be 5 or less.")
      .multipleOf(0.5, "Rating must use 0.5 steps."),
  ),
  is_pinned: z.boolean().optional().default(false),
});

export const createCommentSchema = z
  .object({
    body: z
      .string()
      .trim()
      .min(1, "Comment body is required.")
      .max(1000, "Comments can be up to 1000 characters."),
    parent_id: z.null().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.parent_id) {
      ctx.addIssue({
        code: "custom",
        message: "Replies are not enabled yet.",
        path: ["parent_id"],
      });
    }
  });

export const reviewCollectionStateSchema = z.object({
  reviewIds: z
    .array(z.string().uuid("Invalid review id."))
    .max(50, "Too many reviews requested.")
    .default([]),
});

const analyticsMetadataValueSchema: z.ZodType<
  string | number | boolean | null | string[] | number[] | boolean[]
> = z.union([
  z.string().max(240),
  z.number().finite(),
  z.boolean(),
  z.null(),
  z.array(z.string().max(120)).max(40),
  z.array(z.number().finite()).max(40),
  z.array(z.boolean()).max(40),
]);

export const analyticsEventSchema = z.object({
  eventType: z
    .enum(analyticsAcceptedEventTypes)
    .transform((eventType) => getCanonicalAnalyticsEventType(eventType) ?? eventType),
  source: z
    .string()
    .trim()
    .regex(/^[a-z0-9_:-]{2,80}$/, "Invalid analytics source.")
    .default("web"),
  metadata: z
    .record(
      z.string().refine(isAllowedAnalyticsMetadataKey, {
        message: "Analytics metadata contains a sensitive or invalid key.",
      }),
      analyticsMetadataValueSchema,
    )
    .default({}),
});

export const analyticsEventBatchSchema = z.object({
  events: z.array(analyticsEventSchema).min(1).max(20),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type AuthEmailInput = z.infer<typeof authEmailSchema>;
export type OtpCodeInput = z.infer<typeof otpCodeSchema>;
export type ProfileEditorInput = z.infer<typeof profileEditorSchema>;
export type TasteOnboardingInput = z.infer<typeof tasteOnboardingSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type EntityLibraryMutationInput = z.infer<typeof entityLibraryMutationSchema>;
export type StarterTrackUpsertInput = z.infer<typeof starterTrackUpsertSchema>;
export type StarterTrackArchiveInput = z.infer<typeof starterTrackArchiveSchema>;
export type StarterPreferenceTagInput = z.infer<typeof starterPreferenceTagSchema>;
export type StarterPreferenceTagUpdateInput = z.infer<typeof starterPreferenceTagUpdateSchema>;
export type StarterCandidateQueryInput = z.infer<typeof starterCandidateQuerySchema>;
export type EditorialCandidateListQueryInput = z.infer<typeof editorialCandidateListQuerySchema>;
export type EditorialCandidateUpsertInput = z.infer<typeof editorialCandidateUpsertSchema>;
export type EditorialCandidateDecisionInput = z.infer<typeof editorialCandidateDecisionSchema>;
export type UpdateReviewInput = z.infer<typeof updateReviewSchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type ReviewCollectionStateInput = z.infer<typeof reviewCollectionStateSchema>;
export type AnalyticsEventInput = z.infer<typeof analyticsEventSchema>;
export type AnalyticsEventBatchInput = z.infer<typeof analyticsEventBatchSchema>;
