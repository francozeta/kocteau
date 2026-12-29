import { getSentryOptions } from "./lib/sentry-config";

const options = getSentryOptions({
  production: process.env.NODE_ENV === "production",
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  sampleRate: process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE,
});

// No eager SDK import for deployments with telemetry disabled.
const sentry = options.enabled
  ? import("@sentry/nextjs").then(sdk => { sdk.init(options); return sdk; }).catch(() => null)
  : null;

export function onRouterTransitionStart(...args: Parameters<typeof import("@sentry/nextjs").captureRouterTransitionStart>) {
  void sentry?.then(sdk => sdk?.captureRouterTransitionStart(...args));
}

export function captureClientException(error: Error) {
  void sentry?.then(sdk => sdk?.captureException(error));
}
