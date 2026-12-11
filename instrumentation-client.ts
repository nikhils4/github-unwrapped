import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

// Error reports, tracing and logs from the browser. Off when no DSN is set.
if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV,
    // Every trace locally, one in ten in production.
    tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,
    // One in ten visits is recorded, and every visit that hits an error.
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
    // No IP addresses or other visitor identity.
    dataCollection: { userInfo: false },
    // Noise from visitors' browser extensions, not from this site.
    ignoreErrors: [
      "Could not establish connection. Receiving end does not exist.",
      "The message port closed before a response was received.",
      "Extension context invalidated.",
    ],
    denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari-(web-)?extension:\/\//],
  });

  // Session Replay is big, so it loads after the page is up.
  Sentry.lazyLoadIntegration("replayIntegration")
    .then((replay) => Sentry.addIntegration(replay()))
    .catch(() => {});
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
