"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

/** Shown if the whole page crashes. Reports the crash and offers a way back. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#0b0b0f", color: "#f5f2ea", fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
        <div>
          <h1 style={{ fontSize: 40, margin: "0 0 12px" }}>Something broke.</h1>
          <p style={{ opacity: 0.7, margin: "0 0 24px" }}>It has been reported. Try again.</p>
          <button onClick={reset} style={{ height: 52, padding: "0 28px", borderRadius: 999, border: 0, background: "#c6ff3d", color: "#0b0b0f", fontWeight: 800, fontSize: 16, cursor: "pointer" }}>Reload</button>
        </div>
      </body>
    </html>
  );
}
