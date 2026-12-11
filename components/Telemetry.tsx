"use client";

import { useEffect } from "react";
import { POSTHOG_HOST, POSTHOG_KEY } from "@/lib/logos";

/**
 * Visitor counts with PostHog. Loads only when its key is set on the host, and
 * only after the page is up. Error reports are set up in instrumentation-client.ts.
 */
export default function Telemetry() {
  useEffect(() => {
    if (POSTHOG_KEY) {
      import("posthog-js").then(({ default: posthog }) => {
        posthog.init(POSTHOG_KEY, { api_host: POSTHOG_HOST, person_profiles: "identified_only", capture_pageview: true, disable_session_recording: true });
        (window as unknown as { posthog: unknown }).posthog = posthog;
      }).catch(() => {});
    }
  }, []);
  return null;
}
