import { bindings, defineConfig, defineWorker } from "cf/config";

// Build variables and runtime bindings are separate. Only allowlisted public values
// are copied into the Worker; privileged secrets remain outside the build.
const publicRuntimeKeys = [
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY",
  "NEXT_PUBLIC_SENTRY_DSN",
  "NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE",
  "NEXT_PUBLIC_KOCTEAU_ANALYTICS_ENABLED",
  "STUDIO_PROPOSALS_ENABLED",
] as const;
const publicRuntimeEnv = Object.fromEntries(publicRuntimeKeys.flatMap(key =>
  process.env[key] === undefined ? [] : [[key, bindings.text(process.env[key]!)]],
));

export default defineConfig(({ isPreview }) => ({
  worker: defineWorker({
    name: "kocteau",
    workersDev: false,
    previewUrls: true,
    ...(isPreview ? { observability: { enabled: true, headSamplingRate: 1 } } : {}),
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-12-16",
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*", "!/version.txt", "!/logo.svg", "!/logo-k.png", "!/background-auth.webp", "!/marks/*", "!/testimonials/*", "!/cdn/assets/*", "!/og/kocteau.webp", ...(isPreview ? ["!/publication-demo/*"] : [])],
    },
    env: {
      ...publicRuntimeEnv,
      ...(isPreview ? {
        KOCTEAU_CATALOG_MEASUREMENT: bindings.text("1"),
        NEXT_PUBLIC_SENTRY_DSN: bindings.text(""),
        NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE: bindings.text("0"),
        NEXT_PUBLIC_KOCTEAU_ANALYTICS_ENABLED: bindings.text("0"),
        STUDIO_PROPOSALS_ENABLED: bindings.text("0"),
      } : {}),
      ASSETS: bindings.assets(),
      // Keep staging cache isolated; reuse the existing production namespace.
      VINEXT_KV_CACHE: isPreview
        ? bindings.kv({ id: "8746be1583d74c2387ebb559e8bc4442" })
        : bindings.kv({ id: "be70950ecd414226870192c68ce2c33f" }),
      // Distinct Kocteau namespaces; no account-wide policy or database calls.
      KOCTEAU_DOCUMENT_LIMIT: bindings.rateLimit({ namespace: "62121601", simple: { limit: 180, period: 60 } }),
      // Provider detail reads have a separate budget from interactive search.
      KOCTEAU_RESOLVER_LIMIT: bindings.rateLimit({ namespace: "62121603", simple: { limit: 12, period: 60 } }),
      KOCTEAU_EXPENSIVE_LIMIT: bindings.rateLimit({ namespace: "62121602", simple: { limit: 120, period: 60 } }),
    },
  }),
}));
