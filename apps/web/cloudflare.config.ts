import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "kocteau",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-12-16",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      // Distinct Kocteau namespaces; no account-wide policy or database calls.
      KOCTEAU_DOCUMENT_LIMIT: bindings.rateLimit({ namespace: "62121601", simple: { limit: 180, period: 60 } }),
      KOCTEAU_EXPENSIVE_LIMIT: bindings.rateLimit({ namespace: "62121602", simple: { limit: 120, period: 60 } }),
    },
  }),
});
