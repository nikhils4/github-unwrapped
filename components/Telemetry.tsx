"use client";

import { useEffect } from "react";
import { POSTHOG_HOST, POSTHOG_KEY, SENTRY_DSN } from "@/lib/logos";

/**
 * Visitor counts (PostHog) and error reports (Sentry). Each one loads only when
 * its key is set on the host, and only after the page is up, so neither slows the first paint.
 */
export default function Telemetry() {
  useEffect(() => {
    if (POSTHOG_KEY) {
      import("posthog-js").then(({ default: posthog }) => {
        posthog.init(POSTHOG_KEY, { api_host: POSTHOG_HOST, person_profiles: "identified_only", capture_pageview: true, disable_session_recording: true });
        (window as unknown as { posthog: unknown }).posthog = posthog;
      }).catch(() => {});
    }
    if (SENTRY_DSN) {
      import("@sentry/browser").then((Sentry) => Sentry.init({ dsn: SENTRY_DSN, tracesSampleRate: 0 })).catch(() => {});
    }
  }, []);
  return null;
}
