import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const config: NextConfig = {};

export default withSentryConfig(config, {
  org: "nikhil-singh",
  project: "github-unwrapped",
  // Uploads source maps when the token is set on the build host, so production stack traces are readable.
  authToken: process.env.SENTRY_AUTH_TOKEN,
  widenClientFileUpload: true,
  silent: !process.env.CI,
});
